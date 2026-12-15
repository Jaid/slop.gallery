import type {Pixels} from '../../src/canvas_materials/blinking/lightMap.ts'
import type {Node, NodeMaterial} from 'three/webgpu'

import {describe, expect, mock, spyOn, test} from 'bun:test'

import {time} from 'three/tsl'
import {DataTexture, MeshPhysicalNodeMaterial, Texture} from 'three/webgpu'

import answerRoles from '../../src/canvas_materials/blinking/answerRoles.ts'
import blinkingLights, {readingOf} from '../../src/canvas_materials/blinking/blinkingLights.ts'
import {alternate, blackShare, depthsOf, mapBlackness, mergePieces, overBlack, readingSettings, readLightMap, rolesOf, shapesOf} from '../../src/canvas_materials/blinking/lightMap.ts'
import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import SnowCrustCanvasMaterial from '../../src/canvas_materials/snow-crust/SnowCrustCanvasMaterial.ts'

/** an image of 512 × 256 pixels on a work of 2 × 1 m, as the artworks’ textures hold them */
const artwork = () => new Texture(Object.assign(new EventTarget, {
  width: 512,
  height: 256,
}) as unknown as HTMLCanvasElement)
const size = {
  width: 2,
  height: 1,
}
/** where the bulbs of the test pictures lie along a string, in pixels of a 240 × 80 picture */
const bulbs = [30, 66, 102, 138, 174, 210].map(x => ({
  x,
  y: 40,
}))
const radius = 12
/** A picture of the size of the test pictures, every pixel as `paint` says for its distance from the nearest bulb. */
const painted = (paint: (distance: number, x: number, y: number) => [number, number, number, number], width = 240, height = 80): Pixels => {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.min(...bulbs.map(bulb => Math.hypot(x - bulb.x, y - bulb.y)))
      data.set(paint(distance, x, y), (y * width + x) * 4)
    }
  }
  return {
    data,
    width,
    height,
  }
}
/** a night sky of 50 gray with a string of switched-off bulbs, dark glass outlined in black */
const picture = painted(distance => (distance <= radius - 2 ? [70, 70, 80, 255] : (distance <= radius + 1 ? [5, 5, 5, 255] : [50, 50, 60, 255])))
/** the light map of the picture: its bulbs in red on transparency, which hides gray beneath, as Nano Banana 3 draws it */
const lightMap = painted(distance => (distance <= radius ? [255, 40, 20, 255] : [138, 138, 138, 0]))
/** the same light map drawn a whole bulb off to the side, where the picture has no outlines */
const strayMap = painted((_, x, y) => {
  const distance = Math.min(...bulbs.map(bulb => Math.hypot(x - bulb.x, y - bulb.y - 26)))
  return distance <= radius ? [255, 40, 20, 255] : [0, 0, 0, 255]
})
const valueAt = ({data, width}: Pixels, x: number, y: number, channel: number) => data[(y * width + x) * 4 + channel]
type ValueNode = Node & {
  isConstNode?: true
  value?: unknown
}
/** Every node of the graph a material shows with, each once. */
const nodesOf = (material: NodeMaterial) => {
  const seen = new Set<ValueNode>
  const visit = (node: ValueNode) => {
    if (!seen.has(node)) {
      seen.add(node)
      for (const child of node.getChildren()) {
        visit(child)
      }
    }
  }
  visit(material.outputNode!)
  return seen
}
/** the constants of a material’s graph, which its shader code holds as literals */
const constants = (material: NodeMaterial) => [...nodesOf(material)].filter(node => node.isConstNode).map(node => JSON.stringify(node.value))
describe('reading a light map', () => {
  test('transparency means no light, while an opaque map is read as it is', () => {
    const laid = overBlack(lightMap)
    expect(valueAt(laid, 0, 0, 0)).toBe(0)
    expect(valueAt(laid, bulbs[0].x, bulbs[0].y, 0)).toBe(255)
    expect(valueAt(laid, 0, 0, 3)).toBe(255)
    expect(overBlack(picture)).toBe(picture)
    expect(blackShare(lightMap)).toBeGreaterThan(mapBlackness)
    // only the bulbs’ black outlines
    expect(blackShare(picture)).toBeLessThan(0.1)
  })
  test('the light map is the blackest image if black enough, the picture the last other one before it', () => {
    expect(rolesOf([0.04, 0.98])).toEqual({
      map: 1,
      picture: 0,
    })
    expect(rolesOf([0.98, 0.04])).toEqual({
      map: 0,
      picture: 1,
    })
    expect(rolesOf([0.1, 0.04, 0.99])).toEqual({
      map: 2,
      picture: 1,
    })
    expect(rolesOf([0.49, 0.04])).toEqual({
      map: -1,
      picture: 0,
    })
    expect(rolesOf([0.3])).toEqual({
      map: -1,
      picture: 0,
    })
  })
  test('an answer of one image is the picture, unlooked at; of two, the light map is told apart by its blackness', async () => {
    const one = new Blob(['picture'], {type: 'image/jpeg'})
    const other = new Blob(['light map'], {type: 'image/png'})
    const shares = new Map([[one, 0.04], [other, 0.98]])
    const looked: Array<Blob> = []
    const shareOf = (image: Blob) => {
      looked.push(image)
      return Promise.resolve(shares.get(image)!)
    }
    expect(await answerRoles([one], {shareOf})).toEqual({picture: one})
    expect(looked).toEqual([])
    expect(await answerRoles([one, other], {shareOf})).toEqual({
      picture: one,
      lightMap: other,
    })
    // Two pictures, like the same one twice, bring no light map, and one that can’t be decoded is none either.
    expect(await answerRoles([one, one], {shareOf})).toEqual({picture: one})
    expect(await answerRoles([one, other], {shareOf: image => (image === other ? Promise.reject(new Error('undecodable')) : shareOf(image))})).toEqual({picture: one})
    expect(answerRoles([], {shareOf})).rejects.toThrow('without an image')
    shares.set(one, 0.99)
    looked.length = 0
    expect(await answerRoles([one, other], {
      pictureFirst: true,
      shareOf,
    })).toEqual({
      picture: one,
      lightMap: other,
    })
    expect(looked).toEqual([other])
  })
  test('neighbors along a string take turns', () => {
    expect([...alternate(bulbs)]).toEqual([0, 1, 0, 1, 0, 1])
    expect([...alternate([])]).toEqual([])
  })
  test('a bulb drawn with its filament in black lines is one bulb', () => {
    const width = 60
    const height = 60
    const value = new Uint8Array(width * height)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const distance = Math.hypot(x - 30, y - 30)
        // a disc with a ring of black at radius 10 cutting a smaller disc out of its middle
        value[y * width + x] = distance <= 20 && Math.abs(distance - 10) > 1.5 ? 255 : 0
      }
    }
    const found = shapesOf(value, width, height, readingSettings.floor)
    expect(found.shapes).toHaveLength(2)
    expect(mergePieces(found).shapes).toHaveLength(1)
  })
  test('a bulb is deepest at its heart, whatever its size, and a hole in it is no edge', () => {
    // a disc of radius 20 with a filament of 3 × 3 pixels unlit in its middle, and a disc of radius 4 beside it
    const width = 80
    const height = 50
    const value = new Uint8Array(width * height)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const large = Math.hypot(x - 25, y - 25) <= 20 && (Math.abs(x - 25) > 1 || Math.abs(y - 25) > 1)
        const small = Math.hypot(x - 65, y - 25) <= 4
        value[y * width + x] = large || small ? 255 : 0
      }
    }
    const found = shapesOf(value, width, height, readingSettings.floor)
    expect(found.shapes).toHaveLength(2)
    const depths = depthsOf(found, width, height)
    const at = (x: number, y: number) => depths[y * width + x]
    // Round the filament, the depth stays as deep as the hole were lit: 255 · (20 − 2) / 20, give or take the pixel grid.
    expect(at(27, 25)).toBeGreaterThan(220)
    expect(at(25, 27)).toBeGreaterThan(220)
    // falling toward the edge like a cone: halfway out, 11 pixels from the edge of the 19 or so the deepest lit pixel lies
    expect(at(35, 25)).toBeGreaterThan(125)
    expect(at(35, 25)).toBeLessThan(155)
    expect(at(44, 25)).toBeLessThan(30)
    // The small bulb reaches the same depth at its heart.
    expect(at(65, 25)).toBe(255)
    expect(at(69, 25)).toBeLessThan(80)
    expect(at(2, 2)).toBe(0)
  })
  test('a light map drawn for the picture lights its bulbs in two strings taking turns, each in the color it was drawn and glowing round it', () => {
    const reading = readLightMap(picture, lightMap, readingSettings)
    expect(reading).toMatchObject({
      width: 240,
      height: 80,
      bulbs: 6,
      a: 3,
      b: 3,
      specks: 0,
      agreement: 1,
    })
    const {lightsA, lightsB, masks} = reading.textures!
    const scale = reading.fieldScale
    const fieldWidth = Math.ceil(240 / scale)
    expect(masks).toHaveLength(240 * 80 * 4)
    expect(lightsA).toHaveLength(fieldWidth * Math.ceil(80 / scale) * 4)
    const mask = (x: number, y: number, channel: number) => masks[(y * 240 + x) * 4 + channel]
    const field = (texture: Uint8Array, x: number, y: number, channel: number) => texture[(Math.floor(y / scale) * fieldWidth + Math.floor(x / scale)) * 4 + channel]
    for (const [index, {x, y}] of bulbs.entries()) {
      const [own, other] = index % 2 ? [1, 0] : [0, 1]
      // in its string’s channel, at its heart deepest
      expect(mask(x, y, own)).toBe(255)
      expect(mask(x, y, other)).toBe(0)
      expect(mask(x, y, 2)).toBe(255)
      expect(mask(x + radius - 2, y, 2)).toBeLessThan(80)
      // The light of its string where it lies is its red, the other string out of its reach there.
      const lights = [lightsA, lightsB]
      expect(field(lights[own], x, y, 0)).toBe(255)
      expect(field(lights[own], x, y, 1)).toBeLessThan(80)
      expect(field(lights[own], x, y, 3)).toBe(0)
    }
    // Between two bulbs, nothing is lit, but both strings’ glows reach there.
    expect(mask(48, 40, 0) + mask(48, 40, 1)).toBe(0)
    expect(field(lightsA, 48, 40, 3)).toBeLessThan(255)
    expect(field(lightsB, 48, 40, 3)).toBeLessThan(255)
    // Far above the string, out of reach of either.
    expect(field(lightsA, 120, 0, 3)).toBeGreaterThan(field(lightsA, 48, 40, 3))
  })
  test('a light map off its bulbs agrees with too little of the picture to blink, and an empty one has nothing to light', () => {
    const stray = readLightMap(picture, strayMap, readingSettings)
    expect(stray.bulbs).toBe(6)
    expect(stray.agreement).toBeLessThan(readingSettings.agreement)
    expect(stray.textures).toBeUndefined()
    const empty = readLightMap(picture, painted(() => [0, 0, 0, 0]), readingSettings)
    expect(empty.bulbs).toBe(0)
    expect(empty.textures).toBeUndefined()
    expect(() => readLightMap(picture, painted(() => [0, 0, 0, 0], 120, 40), readingSettings)).toThrow(RangeError)
  })
})
describe('blinking canvas material', () => {
  const blinking = canvasMaterials.blinking
  test('is the Frost Orb’s snow crust with the lights blinking over it along the clock at 45 beats a minute, a beat for each string', () => {
    expect(blinking).toBeInstanceOf(SnowCrustCanvasMaterial)
    const crust = canvasMaterials['snow-crust']
    expect([blinking.strength, blinking.density, blinking.relief]).toEqual([crust.strength, crust.density, crust.relief])
    // what changes the snow crust’s look changes its own, besides the clock
    expect(blinking.influences.map(({base}) => base)).toEqual(['distance', 'time', 'light', 'texture'])
    expect(blinking.influences.filter(({base}) => base === 'distance' || base === 'light')).toEqual(crust.influences.filter(({base}) => base === 'distance' || base === 'light'))
    const material = blinking.createMaterial(artwork(), size)
    const plain = crust.createMaterial(artwork(), size)
    try {
      expect(material).toBeInstanceOf(MeshPhysicalNodeMaterial)
      expect(material.toneMapped).toBe(false)
      expect(material.colorNode).not.toBeNull()
      // The snow crust’s normals and sheen, and its output beneath the lights’.
      expect(material.normalNode).not.toBeNull()
      expect(constants(material).length).toBeGreaterThan(constants(plain).length)
      expect(nodesOf(plain).has(time)).toBe(false)
      expect(blinking.tempo).toBe(45)
      expect(blinking.period).toBe(8 / 3)
      expect(blinking.softness).toBe(1 / 3)
      expect(nodesOf(material).has(time)).toBe(true)
    } finally {
      material.dispose()
      plain.dispose()
    }
  })
  test('lights nothing without a light map and frees its textures along with its material', async () => {
    const disposing = spyOn(DataTexture.prototype, 'dispose')
    try {
      const lights = blinkingLights(artwork())
      expect(await lights.ready).toBe(false)
      for (const node of [lights.masks, lights.lightsA, lights.lightsB]) {
        expect(node.value.image).toMatchObject({
          width: 1,
          height: 1,
        })
      }
      expect([...(lights.masks.value.image as {data: Uint8Array}).data]).toEqual([0, 0, 0, 255])
      lights.dispose()
      expect(disposing).toHaveBeenCalledTimes(3)
      disposing.mockClear()
      blinking.createMaterial(artwork(), size).dispose()
      expect(disposing).toHaveBeenCalledTimes(3)
    } finally {
      disposing.mockRestore()
    }
  })
  test('a light map is read once for whatever asks for its reading', () => {
    const previous = globalThis.createImageBitmap
    // Never decoded, so no worker starts.
    const decoding = mock(() => new Promise<ImageBitmap>(() => {}))
    globalThis.createImageBitmap = decoding
    try {
      const drawn = new Blob(['a light map'], {type: 'image/png'})
      const image = artwork().image as ImageBitmapSource
      const reading = readingOf(drawn, image)
      expect(readingOf(drawn, image)).toBe(reading)
      expect(readingOf(new Blob(['another light map'], {type: 'image/png'}), image)).not.toBe(reading)
      expect(decoding).toHaveBeenCalledTimes(2)
    } finally {
      globalThis.createImageBitmap = previous
    }
  })
  test('a light map it can’t read leaves the lights off, and the material the same pipeline as without one', async () => {
    const warning = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const drawn = new Blob(['no image'], {type: 'image/png'})
      const lights = blinkingLights(artwork(), drawn)
      expect(await lights.ready).toBe(false)
      expect(warning).toHaveBeenCalled()
      lights.dispose()
      const lit = blinking.createMaterial(artwork(), size, {}, drawn)
      const plain = blinking.createMaterial(artwork(), {
        width: 0.5,
        height: 1.5,
      })
      try {
        expect(constants(lit)).toEqual(constants(plain))
      } finally {
        lit.dispose()
        plain.dispose()
      }
      // until the lit one gave up on its light map
      await Bun.sleep(1)
    } finally {
      warning.mockRestore()
    }
  })
})
