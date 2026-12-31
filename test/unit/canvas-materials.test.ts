import type {CanvasMaterialId} from '../../src/canvas_materials/index.ts'
import type {Node} from 'three/webgpu'

import {afterAll, beforeAll, describe, expect, spyOn, test} from 'bun:test'

import {DataTexture, MeshPhysicalNodeMaterial, NodeMaterial, Texture, Vector2} from 'three/webgpu'
import ts from 'typescript'

import LitCanvasMaterial from '../../src/canvas_materials/base/LitCanvasMaterial.ts'
import knifeRelief from '../../src/canvas_materials/impasto/knifeRelief.ts'
import layKnifeStrokes, {ground} from '../../src/canvas_materials/impasto/knifeStrokes.ts'
import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import {canvasMaterialIds, isCanvasMaterialId} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import readCanvasMaterialParameters from '../../src/canvas_materials/lib/canvasMaterialParameters.ts'
import {influenceBases} from '../../src/canvas_materials/lib/influence.ts'
import {readCanvasParameters, shaderParameterNames, shaderParameters, shaderParametersOf} from '../../src/canvas_materials/lib/shaderParameters.ts'
import {loadingItems} from '../../src/lib/loadingItems.ts'

const entries = Object.entries(canvasMaterials) as Array<[CanvasMaterialId, typeof canvasMaterials[CanvasMaterialId]]>
/** an image twice as wide as high, as the artworks’ textures hold them */
const image = Object.assign(new EventTarget, {
  width: 128,
  height: 64,
}) as unknown as HTMLCanvasElement
const artwork = () => new Texture(image)
/** how large the image is on its work, in meters, as large as an ordinary print */
const size = {
  width: 2,
  height: 1,
}
/** A picture shrunk for the strokes to turn by: dark on the left, light on the right, so its contours run up and down. */
const guide = (width: number, height: number) => ({
  width,
  height,
  data: Uint8ClampedArray.from({length: width * height * 4}, (_, index) => (index % 4 === 3 ? 255 : Math.floor(index / 4 % width / width * 255))),
})
/** the texels of the relief the knife lays on a work of this size */
const texels = (width: number, height: number) => {
  const {relief} = knifeRelief(artwork(), {
    width,
    height,
  })
  relief.dispose()
  return [relief.image.width, relief.image.height]
}
/** whether a height is the bare ground’s, as closely as a half float holds it */
const bare = (value: number) => Math.abs(value - ground) < 0.001
const strokeRequest = (density: number) => ({
  guide: guide(140, 70),
  width: 2 * density,
  height: density,
  density,
  size: 1,
})
const materialsFolder = `${import.meta.dir}/../../src/canvas_materials/`
const scripts = new Bun.Glob('*.ts')
/** the helpers of the lib folder a canvas material may paint with: the foil’s and the ghosts’ */
const paintingHelpers = ['foil.ts', 'paintApparitions.ts']
/** identifiers in this finish’s shaders, the finishes and base classes it extends and the painting helpers they import, excluding workers */
const shaderIdentifiers = async (id: CanvasMaterialId) => {
  const material = canvasMaterials[id]
  const folders = entries.filter(([, other]) => material instanceof other.constructor).map(([folder]) => folder)
  const files = folders.flatMap(folder => [...scripts.scanSync(`${materialsFolder}${folder}`)].filter(file => !file.endsWith('.worker.ts')).map(file => `${folder}/${file}`))
  for (let base: unknown = Object.getPrototypeOf(material.constructor); typeof base === 'function' && base.name; base = Object.getPrototypeOf(base)) {
    if (await Bun.file(`${materialsFolder}base/${base.name}.ts`).exists()) {
      files.push(`base/${base.name}.ts`)
    }
  }
  const texts = await Promise.all(files.map(file => Bun.file(`${materialsFolder}${file}`).text()))
  for (const helper of paintingHelpers) {
    if (texts.some(text => text.includes(`from '../lib/${helper}'`))) {
      texts.push(await Bun.file(`${materialsFolder}lib/${helper}`).text())
    }
  }
  const names = new Set<string>
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) {
      names.add(node.text)
    } else {
      ts.forEachChild(node, visit)
    }
  }
  for (const text of texts) {
    visit(ts.createSourceFile('shader.ts', text, ts.ScriptTarget.Latest))
  }
  return names
}
/** TSL signals of the viewing angle, the pixel footprint (apart from the normal helpers’ derivatives) and the clock. */
const influenceSignals = {
  angle: ['half', 'view'],
  distance: ['fine', 'footprint', 'fwidth', 'dFdx', 'dFdy', 'textureSlope', 'foilInk'],
  time: ['deltaTime', 'frameId', 'time', 'timerDelta', 'timerGlobal', 'timerLocal'],
}
type ValueNode = Node & {
  isConstNode?: true
  isUniformNode?: true
  value?: unknown
}
/** Every node in the node graphs a material shades with, each once, in the order they are met. */
const nodesOf = (material: NodeMaterial) => {
  const seen = new Set<ValueNode>
  const visit = (node: Node) => {
    if (seen.has(node)) {
      return
    }
    seen.add(node)
    for (const child of node.getChildren()) {
      visit(child)
    }
  }
  for (const value of Object.values(material)) {
    if ((value as Node | null)?.isNode) {
      visit(value as Node)
    }
  }
  return [...seen]
}
/** Every constant in the node graphs a material shades with, in the order they are met, which its shader code holds as literals: materials differing in one compile a pipeline each. */
const constants = (material: NodeMaterial) => nodesOf(material).filter(node => node.isConstNode).map(node => JSON.stringify(node.value))
/** the values of the uniforms a material shades with, which its pipeline reads as it draws */
const uniformValues = (material: NodeMaterial) => nodesOf(material).filter(node => node.isUniformNode).map(node => node.value)
const previousDocument = globalThis.document
beforeAll(() => {
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        drawImage() {},
        getImageData: (_x: number, _y: number, width: number, height: number) => guide(width, height),
      }),
    }),
  } as unknown as Document
})
afterAll(() => {
  globalThis.document = previousDocument
})
describe('canvas materials', () => {
  test('every id has a canvas material, named after its folder', () => {
    expect(Object.keys(canvasMaterials)).toEqual([...canvasMaterialIds])
    for (const [id, material] of entries) {
      expect(material.constructor.name.toLowerCase()).toBe(`${id.replaceAll('-', '')}canvasmaterial`)
      expect(material.title).toBeTruthy()
      expect(material.description).toBeTruthy()
      expect(material.scale).toBeGreaterThan(0)
      if (!(material instanceof LitCanvasMaterial)) {
        continue
      }
      expect(material.strength).toBeGreaterThan(0)
      expect(material.strength).toBeLessThanOrEqual(1)
    }
    expect(isCanvasMaterialId('moire')).toBe(true)
    expect(isCanvasMaterialId('velvet')).toBe(false)
    expect(isCanvasMaterialId('constructor')).toBe(false)
    expect(isCanvasMaterialId('__proto__')).toBe(false)
    expect(isCanvasMaterialId(undefined)).toBe(false)
  })
  test('the two URL overrides independently accept every registered finish', () => {
    for (const [i, id] of canvasMaterialIds.entries()) {
      const next = canvasMaterialIds[(i + 1) % canvasMaterialIds.length]
      expect(readCanvasMaterialParameters(`http://localhost/?canvas_material=${id}&new_canvas_material=${next}`)).toEqual({
        canvas_material: id,
        new_canvas_material: next,
      })
    }
  })
  test('each lists what changes its look as its shader reads it, once each in the order of the bases, the image always and the light wherever it shades the image in it', async () => {
    for (const [id, material] of entries) {
      const bases = material.influences.map(({base}) => base)
      expect(bases).toEqual(influenceBases.filter(base => bases.includes(base)))
      expect(bases.includes('light'), id).toBe(material instanceof LitCanvasMaterial)
      expect(bases).toContain('texture')
      for (const {description} of material.influences) {
        expect(description === undefined || description.length > 0 && !/NaN|undefined/.test(description)).toBe(true)
      }
      const identifiers = await shaderIdentifiers(id)
      for (const [base, signals] of Object.entries(influenceSignals)) {
        expect(bases.includes(base as keyof typeof influenceSignals), `${id}: ${base}`).toBe(signals.some(name => identifiers.has(name)))
      }
    }
  })
  test('each work gets its own material shading the image, with the same pipeline constants across dimensions and shader parameters', () => {
    const other = new Texture(Object.assign(new EventTarget, {
      width: 40,
      height: 50,
    }) as unknown as HTMLCanvasElement)
    for (const [id, kind] of entries) {
      const map = artwork()
      const one = kind.createMaterial(map, size)
      const twin = kind.createMaterial(map, size)
      const two = kind.createMaterial(other, {
        width: 0.8,
        height: 1,
      }, Object.fromEntries(Object.entries(kind.shaderParameters).map(([name, {max}]) => [name, max])))
      try {
        expect(one, id).toBeInstanceOf(kind instanceof LitCanvasMaterial ? MeshPhysicalNodeMaterial : NodeMaterial)
        expect(twin, id).not.toBe(one)
        expect(one.outputNode, id).not.toBeNull()
        expect(kind instanceof LitCanvasMaterial ? one.colorNode : one.map, id).not.toBeNull()
        expect(constants(two), id).toEqual(constants(one))
      } finally {
        twin.dispose()
        one.dispose()
        two.dispose()
      }
    }
  })
  test('the finishes with edges of their own measure them on the visible print, not on the part of the image cropped out of the frame', () => {
    for (const id of ['linseed', 'ectoplasm', 'spirit-plate'] as const) {
      const kind = canvasMaterials[id]
      const full = kind.createMaterial(artwork(), size)
      const cropped = kind.createMaterial(artwork(), {
        ...size,
        visible: {
          width: 0.6,
          height: 1,
        },
      })
      try {
        expect(uniformValues(full)).toContainEqual(new Vector2(1, 0.5))
        expect(uniformValues(cropped)).toContainEqual(new Vector2(0.3, 0.5))
        expect(constants(cropped)).toEqual(constants(full))
      } finally {
        full.dispose()
        cropped.dispose()
      }
    }
  })
  test('its shader parameters are fields of its own, holding values within their ranges, as the tools know them without loading a shader', () => {
    expect(Object.keys(shaderParameters).every(id => isCanvasMaterialId(id))).toBe(true)
    for (const [id, material] of entries) {
      expect(material.shaderParameters, id).toEqual(shaderParametersOf(id))
      for (const [name, {description, min, max}] of Object.entries(material.shaderParameters)) {
        const value: unknown = Reflect.get(material, name)
        expect(typeof value, `${id}: ${name}`).toBe('number')
        expect(min).toBeLessThan(max)
        expect(value).toBeGreaterThanOrEqual(min)
        expect(value).toBeLessThanOrEqual(max)
        expect(description).toBeTruthy()
      }
    }
    expect(canvasMaterials.azulejo.shaderParameters).toHaveProperty('scale')
    expect(shaderParameterNames()).toContain(shaderParameters.azulejo.scale.description)
  })
  test('a work’s value for a shader parameter reaches the shader as a uniform, and the field’s where it sets none', () => {
    const own = canvasMaterials.azulejo.createMaterial(artwork(), size, {scale: 1.7})
    const plain = canvasMaterials.azulejo.createMaterial(artwork(), size)
    try {
      expect(uniformValues(own)).toContain(1.7)
      expect(uniformValues(plain)).toContain(canvasMaterials.azulejo.scale)
      expect(uniformValues(plain)).not.toContain(1.7)
    } finally {
      own.dispose()
      plain.dispose()
    }
  })
  test('a work only sets the shader parameters its canvas material has, each within its range', () => {
    const {min, max} = shaderParameters.azulejo.scale
    for (const scale of [min, max]) {
      const input = {scale}
      const parameters = readCanvasParameters('azulejo', input)
      expect(parameters).toEqual(input)
      expect(parameters).not.toBe(input)
    }
    expect(readCanvasParameters('azulejo', {})).toEqual({})
    expect(() => readCanvasParameters('azulejo', {grout: 1})).toThrow(`There is no shader parameter “grout”; azulejo has scale (${min}–${max}).`)
    expect(() => readCanvasParameters('linen', {scale: 1})).toThrow('There is no shader parameter “scale”; linen has none.')
    for (const scale of [min - 1, max + 1, Number.NaN, String(min), null]) {
      expect(() => readCanvasParameters('azulejo', {scale})).toThrow(RangeError)
    }
    for (const parameters of [null, [], 2, 'scale']) {
      expect(() => readCanvasParameters('azulejo', parameters)).toThrow(TypeError)
    }
  })
  test('the impasto’s strokes go along with its material', () => {
    const disposing = spyOn(DataTexture.prototype, 'dispose')
    try {
      const material = canvasMaterials.impasto.createMaterial(artwork(), size)
      expect(disposing).not.toHaveBeenCalled()
      material.dispose()
      expect(disposing).toHaveBeenCalledTimes(1)
    } finally {
      disposing.mockRestore()
    }
  })
  test('the knife lays the same strokes on the same picture every time, all over it, and larger strokes otherwise', () => {
    const request = strokeRequest(800)
    const field = layKnifeStrokes(request)
    expect(field).toHaveLength(request.width * request.height)
    expect(layKnifeStrokes(request)).toEqual(field)
    // The bare ground shows through only here and there.
    const bareShare = field.filter(value => bare(value)).length / field.length
    expect(bareShare).toBeGreaterThan(0)
    expect(bareShare).toBeLessThan(0.1)
    expect(layKnifeStrokes({
      ...request,
      size: 2,
    })).not.toEqual(field)
  })
  test('the relief starts bare and receives the same strokes from its workers as a single pass', async () => {
    const {relief, ready} = knifeRelief(artwork(), size)
    const {data, width, height} = relief.image as {
      data: Uint16Array
      height: number
      width: number
    }
    const heights = new Float16Array(data.buffer, data.byteOffset, data.length)
    try {
      expect(width / height).toBeCloseTo(size.width / size.height)
      expect(heights.every(bare)).toBe(true)
      expect(loadingItems().some(item => item.startsWith('knife-strokes:'))).toBe(true)
      const version = relief.version
      await ready
      expect(relief.version).toBeGreaterThan(version)
      expect(heights).toEqual(layKnifeStrokes(strokeRequest(height / size.height)))
    } finally {
      relief.dispose()
    }
  })
  test.each([[4096, 1, 78, 0.019, 4096, 1], [1, 4096, 0.019, 78, 1, 4096]])('a %i × %i strip %f × %f m large gets a drawable, bounded relief', async (w, h, meterWidth, meterHeight, expectedWidth, expectedHeight) => {
    const {relief, ready} = knifeRelief(new Texture({
      width: w,
      height: h,
    } as HTMLCanvasElement), {
      width: meterWidth,
      height: meterHeight,
    })
    try {
      expect([relief.image.width, relief.image.height]).toEqual([expectedWidth, expectedHeight])
      const version = relief.version
      await ready
      expect(relief.version).toBeGreaterThan(version)
    } finally {
      relief.dispose()
    }
  })
  test('relief resolution scales with print size until the texel budget caps it', () => {
    const [smallWidth, smallHeight] = texels(1, 0.5)
    expect(texels(2, 1)).toEqual([2 * smallWidth, 2 * smallHeight])
    const [width, height] = texels(4, 2)
    expect(width / height).toBeCloseTo(2, 2)
    expect(width).toBeLessThan(4 * smallWidth)
    expect(width * height).toBeLessThanOrEqual(2 ** 23)
  })
  test('the strokes are as large in meters whatever the relief’s density', () => {
    const fine = layKnifeStrokes(strokeRequest(800))
    const coarse = layKnifeStrokes(strokeRequest(400))
    // Shrunk to the coarse relief’s texels, the fine relief shows the same paint.
    let difference = 0
    for (let row = 0; row < 400; row++) {
      for (let column = 0; column < 800; column++) {
        const at = (x: number, y: number) => fine[(2 * row + y) * 1600 + 2 * column + x]
        difference += Math.abs((at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4 - coarse[row * 800 + column])
      }
    }
    // Strokes twice or half as large differ by about 0.065.
    expect(difference / coarse.length).toBeLessThan(0.035)
  })
  test('workers laying a relief band by band lay the same strokes as one laying it whole', () => {
    const request = strokeRequest(800)
    const whole = layKnifeStrokes(request)
    const bands = [[0, 213], [213, 600], [600, 800]].map(rows => layKnifeStrokes({
      ...request,
      rows: rows as [number, number],
    }))
    expect(bands.map(band => band.length)).toEqual([213 * 1600, 387 * 1600, 200 * 1600])
    const joined = new Float16Array(whole.length)
    joined.set(bands[0])
    joined.set(bands[1], 213 * 1600)
    joined.set(bands[2], 600 * 1600)
    expect(joined).toEqual(whole)
  })
})
