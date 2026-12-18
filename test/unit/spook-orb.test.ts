import type {NodeMaterial} from 'three/webgpu'

import {describe, expect, mock, spyOn, test} from 'bun:test'

import {time} from 'three/tsl'
import {DataTexture, MeshBasicNodeMaterial, RedFormat, Texture, UnsignedByteType} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import {ghostLevels, revealGhostPixels} from '../../src/canvas_materials/lib/ghostMap.ts'
import {readingOf} from '../../src/canvas_materials/lib/ghostMapWorker.ts'
import ghostTexture from '../../src/canvas_materials/lib/ghostTexture.ts'
import FusionRecipe, {itemIngredient, portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {spookOrb} from '../../src/orbs/index.ts'

/** an image of 512 × 256 pixels on a work of 2 × 1 m, as the artworks’ textures hold them */
const artwork = () => new Texture(Object.assign(new EventTarget, {
  width: 512,
  height: 256,
}) as unknown as HTMLCanvasElement)
const size = {
  width: 2,
  height: 1,
}
type GraphNode = {
  getChildren: () => Iterable<GraphNode>
  isConstNode?: true
  value?: unknown
}
/** Every node of the graph a material shows with, each once. */
const nodesOf = (material: NodeMaterial) => {
  const seen = new Set<GraphNode>
  const visit = (node: GraphNode) => {
    if (!seen.has(node)) {
      seen.add(node)
      for (const child of node.getChildren()) {
        visit(child)
      }
    }
  }
  visit(material.outputNode as unknown as GraphNode)
  return seen
}
/** the constants of a material’s graph, which its shader code holds as literals */
const constants = (material: NodeMaterial) => [...nodesOf(material)].filter(node => node.isConstNode).map(node => JSON.stringify(node.value))
const {haunted} = canvasMaterials
describe('Spook Orb', () => {
  test('asks for ghosts in the words its environment rolls, taking part in the scene, then for the picture without them and a ghost map of them in grays on black, which the director looks for', () => {
    const prompts = [0, 1, 7].map(seed => spookOrb.prompt(seed))
    for (const prompt of prompts) {
      expect(prompt).toStartWith(`${spookOrb.premise}\n\nPlease edit this image and add ghosts that make it `)
      expect(prompt).toContain('.\n\nCome up with creative, cohesive ways to make the ghosts interact with the subject and the scene')
      expect(prompt).toContain('in front of it as well as behind it, and the subject and the scene can react to them\n\nYour output should be two images, two layers of the haunted picture: everything but the ghosts, and the ghosts alone\n\n## image 1\n\nthe haunted picture, but without the ghosts – as if they were invisible')
      expect(prompt).toContain('## image 2\n\na ghost map: a grayscale image on pure black (#000000) containing nothing but the ghosts that haunt the scene of image 1')
      expect(prompt).toContain('Where a ghost is in front of something, image 2 shows the ghost; where something is in front of a ghost, image 2 stays black there')
      expect(prompt).toEndWith('No colors needed – the engine tints the ghosts itself')
    }
    // The rolled words differ, the guidance doesn’t.
    const rolled = new Set(prompts.map(prompt => prompt.split('\n\n')[1]))
    const asked = new Set(prompts.map(prompt => prompt.split('\n\n').slice(2).join('\n\n')))
    expect(rolled.size).toBeGreaterThan(1)
    expect(asked.size).toBe(1)
    for (const seed of [0, 1, 7]) {
      const {contributions} = spookOrb.ingredient(seed)
      expect(contributions.find(part => part.kind === 'instruction')).toEqual({
        kind: 'instruction',
        instruction: spookOrb.prompt(seed),
        separate: spookOrb.separate,
      })
      const recipe = new FusionRecipe([portraitIngredient({source: '/work.jxl'}), itemIngredient(spookOrb.title, spookOrb.ingredient(seed))])
      expect(recipe.canvasMaterial).toBe('haunted')
      expect(recipe.requestedMap).toBe('ghost')
      expect(recipe.pictureInstructions).toEqual([spookOrb.separate.picture])
    }
  })
  test('asks a service that draws one image at a time for the picture haunted without a ghost, its characters frightened, the same in every environment, then for its ghost map', () => {
    const {map, picture} = spookOrb.separate
    expect(map).toBe('ghost')
    expect(picture).toBe('Make this picture look like it is haunted by ghosts, but without showing any: its characters are frightened, and the scene has unusual, uncanny inconsistencies. Don’t paint any ghosts, spirits or apparitions.')
    for (const seed of [0, 1, 7]) {
      const recipe = new FusionRecipe([portraitIngredient({source: '/work.jxl'}), itemIngredient(spookOrb.title, spookOrb.ingredient(seed))])
      expect(recipe.pictureInstructions).toEqual([picture])
    }
    // On another canvas material, nothing would show the ghosts, so none are asked for.
    const forced = new FusionRecipe([portraitIngredient({source: '/work.jxl'}), itemIngredient(spookOrb.title, spookOrb.ingredient(0))], 'ectoplasm')
    expect(forced.requestedMap).toBeUndefined()
    expect(forced.pictureInstructions).toEqual([picture])
  })
})
describe('ghost maps', () => {
  test('a ghost map’s levels are its luminance laid over black, one byte a pixel', () => {
    const levels = ghostLevels({
      data: Uint8Array.of(255, 255, 255, 255, 128, 128, 128, 255, 200, 200, 200, 0, 255, 255, 255, 128, 0, 255, 0, 255, 255, 0, 0, 255),
      width: 3,
      height: 2,
    })
    expect([...levels]).toEqual([255, 128, 0, 128, 182, 54])
  })
  test('the caption model sees the ghosts as mint over a bright picture as over a dark one, nothing where the map draws none or only its faintest mist', () => {
    const picture = {
      data: Uint8ClampedArray.of(255, 255, 255, 255, 0, 0, 0, 255, 90, 40, 20, 255, 255, 255, 255, 255),
      width: 4,
      height: 1,
    }
    revealGhostPixels(picture, Uint8Array.of(255, 255, 0, 10))
    const [white, black, untouched, misted] = [0, 1, 2, 3].map(pixel => [...picture.data.subarray(pixel * 4, pixel * 4 + 4)])
    for (const ghost of [white, black]) {
      // green over red, as mint is
      expect(ghost[1] - ghost[0]).toBeGreaterThan(40)
      expect(ghost[3]).toBe(255)
    }
    expect(white[0]).toBeLessThan(215)
    expect(black[1]).toBeGreaterThan(200)
    expect(untouched).toEqual([90, 40, 20, 255])
    expect(misted).toEqual([255, 255, 255, 255])
    expect(() => revealGhostPixels(picture, Uint8Array.of(0))).toThrow(RangeError)
  })
  test('shows no ghost without a ghost map, a single dark texel of one channel, and frees its textures along with its material', async () => {
    const disposing = spyOn(DataTexture.prototype, 'dispose')
    try {
      const ghosts = ghostTexture()
      expect(await ghosts.ready).toBe(false)
      expect(ghosts.present.value).toBe(0)
      const texture = ghosts.node.value as DataTexture
      expect(texture.image).toMatchObject({
        width: 1,
        height: 1,
      })
      expect([...texture.image.data as Uint8Array]).toEqual([0])
      expect([texture.format, texture.type]).toEqual([RedFormat, UnsignedByteType])
      ghosts.dispose()
      expect(disposing).toHaveBeenCalledTimes(1)
      disposing.mockClear()
      haunted.createMaterial(artwork(), size).dispose()
      expect(disposing).toHaveBeenCalledTimes(1)
    } finally {
      disposing.mockRestore()
    }
  })
  test('a ghost map is decoded once for whatever asks for its reading', () => {
    const previous = globalThis.createImageBitmap
    // Never decoded, so no worker starts.
    const decoding = mock((..._: Array<unknown>) => new Promise<ImageBitmap>(() => {}))
    globalThis.createImageBitmap = decoding
    try {
      const drawn = new Blob(['a ghost map'], {type: 'image/jpeg'})
      const reading = readingOf(drawn)
      expect(readingOf(drawn)).toBe(reading)
      expect(readingOf(new Blob(['another ghost map'], {type: 'image/jpeg'}))).not.toBe(reading)
      expect(decoding).toHaveBeenCalledTimes(2)
      // upside down, its rows running bottom up as the texture’s do, its colors as encoded
      expect(decoding.mock.calls[0]).toEqual([drawn, {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
        imageOrientation: 'flipY',
      }])
    } finally {
      globalThis.createImageBitmap = previous
    }
  })
  test('a ghost map it can’t read shows no ghost, and the material the same pipeline as without one', async () => {
    const warning = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const drawn = new Blob(['no image'], {type: 'image/jpeg'})
      const ghosts = ghostTexture(drawn)
      expect(await ghosts.ready).toBe(false)
      expect(ghosts.present.value).toBe(0)
      expect(warning).toHaveBeenCalled()
      ghosts.dispose()
      const shown = haunted.createMaterial(artwork(), size, {}, {ghost: drawn})
      const plain = haunted.createMaterial(artwork(), {
        width: 0.5,
        height: 1.5,
      })
      try {
        expect(constants(shown)).toEqual(constants(plain))
      } finally {
        shown.dispose()
        plain.dispose()
      }
      // until the haunted material gave up on its ghost map
      await Bun.sleep(1)
    } finally {
      warning.mockRestore()
    }
  })
})
describe('haunted canvas material', () => {
  test('shows the image as a flat work does, with nothing but the ghosts over it, which appear seen at a slant with the color correction round them and move along the clock', () => {
    expect(haunted.revealFrom).toBeLessThan(haunted.revealTo)
    expect(haunted.ghostGlow).toBeGreaterThan(0)
    for (const share of [haunted.correction.focus, haunted.correction.ghosts, haunted.correction.blackPoint]) {
      expect(share).toBeGreaterThanOrEqual(0)
      expect(share).toBeLessThanOrEqual(1)
    }
    const influences = Object.fromEntries(haunted.influences.map(({base, description}) => [base, description]))
    // no finish of its own, so nothing the room’s light or the distance changes
    expect(Object.keys(influences)).toEqual(['angle', 'time', 'texture'])
    expect(influences.angle).toBe('ghosts the image model drew along with the image gather out of a swirling cloud from 15° off head-on and show fully from 60°, while the picture takes on a color correction')
    expect(influences.time).toBe('the ghosts waver by up to 2\u{202F}mm and their glow breathes by 30%, each at its own pace; their wisps flow upward at 2\u{202F}cm a second with plumes rising off them; every 12\u{202F}s, mostly, their signal tears into bands for a moment')
    expect(influences.texture).toBe('the image as a flat work shows it, with a color correction within 4\u{202F}cm of the ghosts while they show; the ghost map’s levels: each ghost hides up to 40% of what lies behind it, more over a bright picture, and glows 2× its color where the map is white, its brightest parts up to 5.5×')
    const map = artwork()
    const shown = haunted.createMaterial(map, size)
    try {
      // unlit, as a flat work shows its image
      expect(shown).toBeInstanceOf(MeshBasicNodeMaterial)
      expect(shown.map).toBe(map)
      expect(nodesOf(shown).has(time as unknown as GraphNode)).toBe(true)
    } finally {
      shown.dispose()
    }
  })
})
