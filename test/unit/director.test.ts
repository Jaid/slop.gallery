import type {CanvasMaterialId} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import type {ImageMaps} from '../../src/canvas_materials/lib/imageMaps.ts'
import type {PortraitFrameId} from '../../src/frames/lib/frameParameter.ts'
import type {AiBackend} from '../../src/lib/ai/backends/index.ts'
import type {AiSettings} from '../../src/lib/ai/settings.ts'
import type {FusionOptions, FusionSpec} from '../../src/lib/gallery/fusion/Fusion.ts'
import type {FusionMaking, FusionResults} from '../../src/lib/gallery/fusion/resultSharing.ts'
import type {FusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import type {Portrait, ThrownItem} from '../../src/lib/gallery/types.ts'

import {afterEach, beforeEach, expect, mock, spyOn, test} from 'bun:test'

import {vec3} from 'math'
import hsl from 'okhsl'

import * as lights from '../../src/canvas_materials/blinking/blinkingLights.ts'
import {readingSettings, readLightMap} from '../../src/canvas_materials/blinking/lightMap.ts'
import * as ghostMaps from '../../src/canvas_materials/lib/ghostMapWorker.ts'
import {createAiBackend} from '../../src/lib/ai/backends/index.ts'
import GalleryDirector from '../../src/lib/ai/GalleryDirector.ts'
import {readAiSettings} from '../../src/lib/ai/settings.ts'
import SoundEngine from '../../src/lib/audio/SoundEngine.ts'
import {arrivalFrame, interactWithTarget, newPortrait} from '../../src/lib/gallery/actions.ts'
import defaultPortraits from '../../src/lib/gallery/defaultPortraits.ts'
import Fusion from '../../src/lib/gallery/fusion/Fusion.ts'
import FusionRecipe, {itemIngredient, portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {implosion, introSeconds} from '../../src/lib/gallery/fusion/intro.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {fusionTiming, nextTurn, vanished} from '../../src/lib/gallery/fusion/timing.ts'
import portraitObjects from '../../src/lib/gallery/portraitObjects.ts'
import {useGallery} from '../../src/lib/gallery/store.ts'
import {revealCaption, withCaption, withholdCaption} from '../../src/lib/gallery/withheldCaption.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import {attachDirector} from '../../src/lib/useGalleryAI.ts'
import {xrayEngine} from '../../src/lib/xray/index.ts'
import {christmasOrb, spookOrb, transparentOrb} from '../../src/orbs/index.ts'
import samplePortraits from './fixtures/portraits.ts'

const defaults: AiSettings = readAiSettings()
const original = {
  ...useGallery.getState(),
  portraits: samplePortraits.map(p => ({...p})),
}
const a = new Blob(['hanging'], {type: 'image/webp'})
const b = new Blob(['thrown'], {type: 'image/webp'})
beforeEach(() => {
  useGallery.setState(original, true)
  useGallery.setState({
    sound: false,
    portraits: original.portraits.slice(0, 2).map((p, i) => ({
      ...p,
      id: i ? 'b' : 'a',
      portfolioTitle: 'Test Portfolio',
      source: i ? b : a,
      hung: !i,
      wallId: i ? undefined : p.wallId,
    })),
  })
})
/** a prop contributing its studio photograph */
const apple: ThrownItem = {
  id: 'prop-apple',
  title: 'the apple',
  ingredient: () => ({
    contributions: [
      {
        kind: 'image',
        image: Promise.resolve(new Blob(['apple'], {type: 'image/webp'})),
      },
    ],
  }),
}
/** an orb contributing a prompt and showing by a glow and its contents, which a success uses up */
const testOrb: ThrownItem = {
  id: 'prop-orb-test',
  title: 'Test Orb',
  consumable: true,
  ingredient: () => ({
    contributions: [
      {
        kind: 'prompt',
        recipe: 'test',
      },
    ],
    glow: hsl.integer(295, 100, 50.6),
    look: spookOrb.contents,
    mood: 'spook',
  }),
}
/** an orb without any contribution, like the Transparent Orb */
const clearOrb: ThrownItem = {
  id: 'prop-orb-clear',
  title: 'Clear Orb',
  consumable: true,
  ingredient: () => ({contributions: []}),
}
/** the item, contributing the frame too */
const framing = (item: ThrownItem, frame: PortraitFrameId): ThrownItem => ({
  ...item,
  ingredient: () => {
    const ingredient = item.ingredient()
    return {
      ...ingredient,
      contributions: [
        ...ingredient.contributions,
        {
          kind: 'frame',
          frame,
        },
      ],
    }
  },
})
/** the item, contributing the canvas material too */
const finishing = (item: ThrownItem, canvasMaterial: CanvasMaterialId): ThrownItem => ({
  ...item,
  ingredient: () => {
    const ingredient = item.ingredient()
    return {
      ...ingredient,
      contributions: [
        ...ingredient.contributions,
        {
          kind: 'canvasMaterial',
          canvasMaterial,
        },
      ],
    }
  },
})
const instant: FusionTiming = {
  rhythm: fusionTiming.rhythm,
  intro: 0,
  lull: 0,
  image: 1,
  imageLead: 0,
  imageFadeout: 0.24,
  imageGap: 0,
  minimum: 0,
  climax: 0,
  delivery: 0,
  vanish: 0,
  fizzle: 0,
}
class TestDirector extends GalleryDirector {
  /** the shape the image model was asked for */
  aspect: number | undefined
  /** what the caption was asked to be written of */
  captioned: Blob | undefined
  /** which results it saves, none unless a test asks for them */
  override downloads: FusionResults = false
  flavorResult = Promise.withResolvers<Partial<Portrait>>()
  /** keeps a result ready to show, like the gallery’s texture cache */
  hold: FusionOptions['hold']
  /** the maps the image model draws along with the result, if any */
  maps: ImageMaps | undefined
  opened: Array<Fusion> = []
  partial: ((partial: Partial<Portrait>) => void) | undefined
  /** the recipe the result was asked to be made of, if one was asked for */
  recipe: FusionRecipe | undefined
  result = Promise.withResolvers<Blob>()
  /** the pixel size of the result */
  resultSize = [1024, 1024]
  /** the results it saved as downloads, by file name */
  saved: Array<[Blob, string]> = []
  /** what the image model was told to give up by */
  signal: AbortSignal | undefined
  /** which results it posts, none unless a test asks for them */
  override webhook: FusionResults = false
  override webhookEndpoint: string | undefined = 'https://hooks.test/fusion'
  constructor(settings: AiSettings, private timing = instant) {
    super(settings, createAiBackend(settings))
  }
  protected override generate(recipe: FusionRecipe, signal: AbortSignal, aspect: number) {
    this.recipe = recipe
    this.signal = signal
    this.aspect = aspect
    // Like the image model, it waits for every image, like a prop’s photograph, which may fail.
    return recipe.images().then(() => this.sized())
  }
  protected override generateFlavor(image: Blob, partial: (partial: Partial<Portrait>) => void) {
    this.captioned = image
    this.partial = partial
    return this.flavorResult.promise
  }
  protected override openFusion(spec: FusionSpec) {
    const fusion = new Fusion(spec, {
      frame: portalFrame(spec.work, {
        floor: 0,
        room: 5,
        sides: [3, 3],
      }),
      timing: this.timing,
      hold: this.hold,
    })
    this.opened.push(fusion)
    return fusion
  }
  // The test images are no images, so they pass for WebPs as they are.
  protected override async resultWebp(image: Blob | string) {
    return image as Blob
  }
  protected override saveResult(webp: Blob, fileName: string) {
    this.saved.push([webp, fileName])
  }
  private async sized() {
    const image = await this.result.promise
    const [width, height] = this.resultSize
    return {
      image,
      width,
      height,
      ...this.maps ? {maps: this.maps} : {},
    }
  }
}
test('fusion keeps both originals until success and commits one change', async () => {
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  const job = director.fuse('a', 'b')
  expect(await director.recipe!.images()).toEqual([a, b])
  expect(director.recipe!.ingredients.map(ingredient => ingredient.kind)).toEqual(['portrait', 'portrait'])
  expect(useGallery.getState().portraits).toHaveLength(2)
  const fused = new Blob(['result'], {type: 'image/webp'})
  director.result.resolve(fused)
  await job
  expect(useGallery.getState().portraits).toHaveLength(1)
  expect(useGallery.getState().portraits[0].source).toBe(fused)
  director.dispose()
})
const christmas: ThrownItem = {
  id: christmasOrb.propId,
  title: christmasOrb.title,
  consumable: true,
  ingredient: () => christmasOrb.ingredient(0),
}
test('a Christmas fusion keeps brewing until its bulbs are ready and only then consumes the orb', async () => {
  const director = new TestDirector(defaults)
  const image = new Blob(['result'], {type: 'image/webp'})
  const map = new Blob(['bulbs'], {type: 'image/png'})
  const started = Promise.withResolvers<void>()
  const ready = Promise.withResolvers<Awaited<ReturnType<typeof lights.readingOf>>>()
  using reading = spyOn(lights, 'readingOf').mockImplementation(() => {
    started.resolve()
    return ready.promise
  })
  try {
    director.maps = {light: map}
    const job = director.fuseItem('a', christmas)
    director.result.resolve(image)
    await started.promise
    expect(reading).toHaveBeenCalledTimes(1)
    const [[drawn, picture]] = reading.mock.calls
    expect(drawn).toBe(map)
    // It is read against the result’s own image.
    const previous = globalThis.createImageBitmap
    const decode = mock(async (_image: ImageBitmapSource) => ({}) as ImageBitmap)
    globalThis.createImageBitmap = decode
    try {
      await picture()
    } finally {
      globalThis.createImageBitmap = previous
    }
    expect(decode).toHaveBeenCalledWith(image)
    expect(director.opened[0].outcome).toBeUndefined()
    expect(useGallery.getState().portraits[0].source).toBe(a)
    expect(useGallery.getState().consumed).not.toContain(christmas.id)
    const pixels = {
      width: 32,
      height: 32,
      data: new Uint8Array(32 * 32 * 4),
    }
    for (let y = 12; y < 20; y++) {
      pixels.data.fill(255, (y * 32 + 12) * 4, (y * 32 + 20) * 4)
    }
    ready.resolve(readLightMap(pixels, pixels, readingSettings))
    await job
    expect(director.opened[0].outcome?.kind).toBe('success')
    expect(useGallery.getState().portraits[0].maps).toEqual({light: map})
    expect(useGallery.getState().consumed).toContain(christmas.id)
  } finally {
    director.dispose()
  }
})
test('a missing or unusable Christmas light map preserves the original and the orb', async () => {
  const blank = {
    width: 2,
    height: 2,
    data: new Uint8Array(16),
  }
  using reading = spyOn(lights, 'readingOf').mockResolvedValue(readLightMap(blank, blank, readingSettings))
  for (const maps of [undefined, {ghost: new Blob(['ghosts'], {type: 'image/jpeg'})}, {light: new Blob(['blank'], {type: 'image/png'})}]) {
    const director = new TestDirector(defaults)
    try {
      director.maps = maps
      const job = director.fuseItem('a', christmas)
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      expect(director.opened[0].outcome?.kind).toBe('failure')
      expect(useGallery.getState().portraits[0].source).toBe(a)
      expect(useGallery.getState().consumed).not.toContain(christmas.id)
    } finally {
      director.dispose()
    }
  }
  expect(reading).toHaveBeenCalledTimes(1)
})
const spook: ThrownItem = {
  id: spookOrb.propId,
  title: spookOrb.title,
  consumable: true,
  ingredient: () => spookOrb.ingredient(0),
}
/** the reading of a ghost map of 10 × 10 pixels, black but for `ghostly` of them, which show a ghost */
const ghostReading = (ghostly: number) => {
  const levels = new Uint8Array(100)
  levels.fill(200, 0, ghostly)
  return {
    levels,
    width: 10,
    height: 10,
  }
}
test('a Spook fusion keeps brewing until its ghost map is read and only then consumes the orb, its caption written of the picture with the ghosts revealed', async () => {
  const director = new TestDirector(defaults)
  const image = new Blob(['result'], {type: 'image/webp'})
  const map = new Blob(['ghosts'], {type: 'image/jpeg'})
  const revealed = new Blob(['revealed'], {type: 'image/webp'})
  const started = Promise.withResolvers<void>()
  const ready = Promise.withResolvers<Awaited<ReturnType<typeof ghostMaps.readingOf>>>()
  using reading = spyOn(ghostMaps, 'readingOf').mockImplementation(() => {
    started.resolve()
    return ready.promise
  })
  using revealing = spyOn(ghostMaps, 'revealGhosts').mockResolvedValue(revealed)
  try {
    director.maps = {ghost: map}
    const job = director.fuseItem('a', spook)
    director.result.resolve(image)
    await started.promise
    expect(reading).toHaveBeenCalledWith(map)
    expect(director.recipe?.requestedMap).toBe('ghost')
    expect(director.opened[0].outcome).toBeUndefined()
    expect(useGallery.getState().consumed).not.toContain(spook.id)
    ready.resolve(ghostReading(3))
    await job
    expect(director.opened[0].outcome?.kind).toBe('success')
    expect(useGallery.getState().portraits[0]).toMatchObject({
      canvasMaterial: 'haunted',
      maps: {ghost: map},
    })
    expect(useGallery.getState().consumed).toContain(spook.id)
    while (!director.captioned) {
      await Bun.sleep(1)
    }
    expect(director.captioned).toBe(revealed)
    expect(revealing).toHaveBeenCalledWith(image, map)
  } finally {
    director.dispose()
  }
})
test('a missing, unreadable or empty ghost map preserves the original and the orb', async () => {
  const empty = new Blob(['an empty black canvas'], {type: 'image/jpeg'})
  const broken = new Blob(['no image'], {type: 'image/jpeg'})
  using reading = spyOn(ghostMaps, 'readingOf').mockImplementation(map => (map === empty ? Promise.resolve(ghostReading(0)) : Promise.reject(new Error('undecodable'))))
  for (const maps of [undefined, {light: empty}, {ghost: empty}, {ghost: broken}]) {
    const director = new TestDirector(defaults)
    try {
      director.maps = maps
      const job = director.fuseItem('a', spook)
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      expect(director.opened[0].outcome?.kind).toBe('failure')
      expect(useGallery.getState().portraits[0].source).toBe(a)
      expect(useGallery.getState().consumed).not.toContain(spook.id)
    } finally {
      director.dispose()
    }
  }
  expect(reading).toHaveBeenCalledTimes(2)
})
test('a result keeps the maps the image model drew along with it, a new image leaves the hung portrait’s maps and crop behind and the portrait coming back unchanged keeps its own', async () => {
  const crop = {
    x: 0.3,
    y: 0.25,
    radius: 0.4,
  }
  const own: ImageMaps = {light: new Blob(['its own light map'], {type: 'image/png'})}
  const drawn: ImageMaps = {ghost: new Blob(['the new ghost map'], {type: 'image/jpeg'})}
  const fuse = async (item: ThrownItem, maps?: ImageMaps) => {
    useGallery.setState({
      consumed: [],
      portraits: [{
        ...original.portraits[0],
        id: 'a',
        source: a,
        hung: true,
        maps: own,
        crop,
      }],
    })
    const director = new TestDirector({
      ...defaults,
      ai: false,
    })
    director.maps = maps
    try {
      const job = director.fuseItem('a', item)
      expect(director.opened[0].spec.looks[0]).toEqual({
        source: a,
        crop,
      })
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      return useGallery.getState().portraits.find(p => p.id === 'a')!
    } finally {
      director.dispose()
    }
  }
  const haunted = await fuse(testOrb, drawn)
  expect(haunted.maps).toBe(drawn)
  expect(haunted).not.toHaveProperty('crop')
  expect(await fuse(testOrb)).not.toHaveProperty('maps')
  const unchanged = await fuse(clearOrb, drawn)
  expect(unchanged.maps).toBe(own)
  expect(unchanged.crop).toBe(crop)
})
test('the caption of a work with a ghost map is written of its image with the ghosts revealed over it, and of the image alone where they can’t be laid over it', async () => {
  const revealed = new Blob(['revealed'], {type: 'image/webp'})
  const ghost = new Blob(['a ghost map'], {type: 'image/jpeg'})
  const revealing = spyOn(ghostMaps, 'revealGhosts').mockImplementation((picture, map) => (picture === a && map === ghost ? Promise.resolve(revealed) : Promise.reject(new Error('undecodable'))))
  const warning = spyOn(console, 'warn').mockImplementation(() => {})
  const director = new TestDirector(defaults)
  try {
    const captioned = (): Blob | undefined => director.captioned
    const caption = async (maps?: ImageMaps) => {
      director.captioned = undefined
      director.flavorResult = Promise.withResolvers()
      const job = director.flavor({
        ...useGallery.getState().portraits[0],
        ...maps ? {maps} : {},
      })
      while (!captioned()) {
        await Bun.sleep(1)
      }
      director.flavorResult.resolve({})
      await job
      return captioned()
    }
    expect(await caption({ghost})).toBe(revealed)
    expect(await caption()).toBe(a)
    expect(await caption({light: ghost})).toBe(a)
    expect(revealing).toHaveBeenCalledTimes(1)
    expect(warning).not.toHaveBeenCalled()
    expect(await caption({ghost: new Blob(['another ghost map'], {type: 'image/jpeg'})})).toBe(a)
    expect(warning).toHaveBeenCalledTimes(1)
  } finally {
    director.dispose()
    revealing.mockRestore()
    warning.mockRestore()
  }
})
test('native works, imports and fusion results take independent canvas material overrides', async () => {
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location')
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  director.result.resolve(b)
  try {
    for (const [query, native, output] of [
      ['canvas_material=linen', 'linen', undefined],
      ['new_canvas_material=wax', undefined, 'wax'],
      ['canvas_material=linen&new_canvas_material=wax', 'linen', 'wax'],
      ['canvas_material=velvet&new_canvas_material', undefined, undefined],
    ] as const) {
      Object.defineProperty(globalThis, 'location', {
        configurable: true,
        value: new URL(`https://slop.gallery/?${query}`),
      })
      const works = defaultPortraits(7)
      expect(works.every(work => work.canvasMaterial === native)).toBe(true)
      const imported = newPortrait(b, 1, 1)
      expect(imported.canvasMaterial).toBe(output)
      const hung = {
        ...works[0],
        source: a,
      }
      useGallery.getState().commit([hung, imported])
      await director.fuse(hung.id, imported.id)
      const [result] = useGallery.getState().portraits
      expect(result.source).toBe(b)
      // Without the override, the hung native work passes its own on.
      expect(result.canvasMaterial).toBe(output ?? native)
    }
  } finally {
    director.dispose()
    if (location) {
      Object.defineProperty(globalThis, 'location', location)
    } else {
      Reflect.deleteProperty(globalThis, 'location')
    }
  }
})
for (const partner of ['work', 'orb']) {
  test(`a fusion with a thrown ${partner} frames the result in its own shape at the area of the hung portrait’s frame`, async () => {
    useGallery.getState().update('a', {
      width: 3,
      height: 2,
    })
    const director = new TestDirector({
      ...defaults,
      ai: false,
    })
    try {
      // Asked for 3:2, the model still made something squarer.
      director.resultSize = [1200, 1000]
      const job = partner === 'orb' ? director.fuseItem('a', testOrb) : director.fuse('a', 'b')
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      expect(director.aspect).toBe(1.5)
      const portrait = useGallery.getState().portraits.find(p => p.id === 'a')!
      expect(portrait.width / portrait.height).toBeCloseTo(1.2, 9)
      expect(portrait.width * portrait.height).toBeCloseTo(6, 9)
    } finally {
      director.dispose()
    }
  })
}
test('failed fusion releases both originals', async () => {
  const director = new TestDirector(defaults)
  const job = director.fuse('a', 'b')
  director.result.reject(new Error('Provider unavailable'))
  await job
  expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
  expect(useGallery.getState().portraits.some(p => p.fusing || p.reserved)).toBe(false)
  director.dispose()
})
test('removing one original releases the survivor and ignores late success', async () => {
  const director = new TestDirector(defaults)
  const job = director.fuse('a', 'b')
  useGallery.getState().remove('a')
  director.result.resolve(new Blob(['late']))
  await job
  expect(useGallery.getState().portraits).toHaveLength(1)
  expect(useGallery.getState().portraits[0]).toMatchObject({
    id: 'b',
    reserved: false,
  })
  director.dispose()
})
test('canceling a director prevents late changes', async () => {
  const director = new TestDirector(defaults)
  const job = director.fuse('a', 'b')
  director.dispose()
  director.result.resolve(new Blob(['late']))
  await job
  expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
})
test('paints a work’s X-ray through its backend in the shape asked for until it is disposed, and none without AI', async () => {
  const director = new TestDirector(defaults)
  const {backend} = director as unknown as {backend: AiBackend}
  const painted = new Blob(['radiograph'], {type: 'image/webp'})
  using xray = spyOn(backend, 'xray').mockResolvedValue(painted)
  expect(await director.xray(a, 1.5)).toBe(painted)
  expect(xray).toHaveBeenCalledTimes(1)
  const [image, {aspect, signal}] = xray.mock.calls[0]
  expect(image).toBe(a)
  expect(aspect).toBe(1.5)
  expect(signal.aborted).toBe(false)
  director.dispose()
  expect(signal.aborted).toBe(true)
  // The backend’s word only counts as an image.
  const sloppy = new TestDirector(defaults)
  using wrong = spyOn((sloppy as unknown as {backend: AiBackend}).backend, 'xray').mockResolvedValue(new Blob(['{}'], {type: 'application/json'}))
  await expect(sloppy.xray(a, 1)).rejects.toThrow()
  expect(wrong).toHaveBeenCalledTimes(1)
  sloppy.dispose()
  const offline = new TestDirector({
    ...defaults,
    ai: false,
  })
  using unpainted = spyOn((offline as unknown as {backend: AiBackend}).backend, 'xray')
  await expect(offline.xray(a, 1)).rejects.toThrow('Without AI')
  expect(unpainted).not.toHaveBeenCalled()
  offline.dispose()
})
test('a fusion asks its backend to merge in the world of the environment’s seed, which the service rolls the words of its prompts’ recipes in', async () => {
  const director = new TestDirector(defaults)
  const {backend} = director as unknown as {backend: AiBackend}
  using merge = spyOn(backend, 'merge').mockRejectedValue(new Error('Asked.'))
  const recipe = new FusionRecipe([portraitIngredient({source: a}), itemIngredient(spookOrb.title, spookOrb.ingredient(environmentSeed))])
  // the director’s own generate, which TestDirector stands in for everywhere else
  const generate = Reflect.get(GalleryDirector.prototype, 'generate') as (recipe: FusionRecipe, signal: AbortSignal, aspect: number, ground: Blob) => Promise<unknown>
  await expect(generate.call(director, recipe, AbortSignal.timeout(5000), 1.5, a)).rejects.toThrow('Asked.')
  expect(merge).toHaveBeenCalledTimes(1)
  const [asked, options] = merge.mock.calls[0]
  expect(asked).toBe(recipe)
  expect(options).toMatchObject({
    aspect: 1.5,
    seed: environmentSeed,
  })
  director.dispose()
})
/** Aim at a portfolio work’s name plate, with no caption to listen to yet. */
const aimAtWork = (ai = true) => {
  const director = new TestDirector({
    ...defaults,
    ai,
  })
  const detach = attachDirector(director)
  const work = () => useGallery.getState().portraits[0]
  const {id} = work()
  useGallery.getState().update(id, {
    description: undefined,
    narration: undefined,
    year: 1924,
  })
  useGallery.setState({
    active: id,
    activeLabel: id,
  })
  portraitObjects.set(id, {} as never)
  return {
    director,
    work,
    [Symbol.dispose]() {
      portraitObjects.delete(id)
      detach()
    },
  }
}
test('E interprets a portfolio work once, rewrites its title and byline as the caption arrives and leaves listening to the next press', async () => {
  using target = aimAtWork()
  const {director, work} = target
  using flavor = spyOn(director, 'flavor')
  using listen = spyOn(director.narrator, 'enqueue')
  using sound = spyOn(SoundEngine, 'get').mockReturnValue({resume: async () => {}} as unknown as SoundEngine)
  const {id, creator, year} = work()
  const plate = {
    title: 'Another title',
    creator: 'Someone else',
    year: 2026,
  }
  interactWithTarget()
  expect(work()).toMatchObject({
    pending: true,
    interacted: true,
  })
  interactWithTarget()
  expect(flavor).toHaveBeenCalledTimes(1)
  await Promise.resolve()
  director.partial!({title: 'Another'})
  expect(work()).toMatchObject({
    title: 'Another',
    creator,
    year,
  })
  expect(work().description).toBeUndefined()
  director.partial!({
    ...plate,
    description: 'First words',
  })
  expect(work()).toMatchObject({
    ...plate,
    description: 'First words',
    pending: true,
  })
  const final = {
    title: 'The final title',
    creator: 'The curator',
    year: 2025,
    description: 'First words and last.',
  }
  director.flavorResult.resolve(final)
  await flavor.mock.results[0].value
  expect(work()).toMatchObject({
    ...final,
    pending: false,
  })
  expect(listen).not.toHaveBeenCalled()
  expect(sound).not.toHaveBeenCalled()
  useGallery.setState({activeLabel: null})
  interactWithTarget()
  expect(listen).toHaveBeenCalledWith(id)
  expect(flavor).toHaveBeenCalledTimes(1)
})
test('a work whose name plate the curator’s eye holds withholds the title, creator and year the curator writes until it is revealed, while its description arrives at once', async () => {
  using target = aimAtWork()
  const {director, work} = target
  using flavor = spyOn(director, 'flavor')
  const {id, title, creator, year} = work()
  interactWithTarget()
  withholdCaption(id)
  await Promise.resolve()
  const crop = {
    x: 0.2,
    y: 0.4,
    radius: 0.5,
  }
  director.partial!({crop})
  expect(work().crop).toBe(crop)
  director.partial!({
    title: 'Another title',
    description: 'First words',
  })
  expect(work()).toMatchObject({
    title,
    creator,
    year,
    description: 'First words',
    withheld: {title: 'Another title'},
  })
  const final = {
    title: 'The final title',
    creator: 'The curator',
    year: 2025,
    description: 'First words and last.',
  }
  director.flavorResult.resolve(final)
  await flavor.mock.results[0].value
  // Written, the caption still waits for the name plate to roll to it, which shows it meanwhile.
  expect(work()).toMatchObject({
    title,
    creator,
    year,
    description: final.description,
    pending: false,
  })
  expect(withCaption(work())).toMatchObject(final)
  expect(work().crop).toBe(crop)
  revealCaption(id)
  expect(work()).toMatchObject(final)
  expect(work().withheld).toBeUndefined()
})
test('an answer without a caption leaves Interpret available for another try', async () => {
  using target = aimAtWork()
  const {director, work} = target
  using flavor = spyOn(director, 'flavor')
  useGallery.getState().update(work().id, {
    creator: undefined,
    year: undefined,
  })
  director.flavorResult.resolve({
    description: '  ',
    creator: 'A guess',
  })
  interactWithTarget()
  await flavor.mock.results[0].value
  expect(work().description).toBeUndefined()
  expect(work().creator).toBe('A guess')
  director.flavorResult = Promise.withResolvers()
  interactWithTarget()
  director.flavorResult.resolve({
    creator: '  ',
    description: 'A second try.',
  })
  await flavor.mock.results[1].value
  expect(work().description).toBe('A second try.')
  expect(work().creator).toBe('A guess')
})
test('E leaves an untold work untouched without AI', () => {
  using target = aimAtWork(false)
  using flavor = spyOn(target.director, 'flavor')
  interactWithTarget()
  expect(flavor).not.toHaveBeenCalled()
  expect(target.work().interacted).toBeUndefined()
})
test('E cannot interpret a work while the player carries something or a fusion has the work', () => {
  using target = aimAtWork()
  using flavor = spyOn(target.director, 'flavor')
  const {id} = target.work()
  useGallery.setState({held: 'b'})
  interactWithTarget()
  useGallery.setState({held: null})
  useGallery.getState().update(id, {fusing: true})
  interactWithTarget()
  useGallery.getState().update(id, {
    fusing: false,
    reserved: true,
  })
  interactWithTarget()
  expect(flavor).not.toHaveBeenCalled()
  expect(target.work().interacted).toBeUndefined()
})
/** A new import has no name plate yet, so the model writes that along with the description. */
const unlabeled = () => {
  const portrait = newPortrait(a, 1, 1)
  useGallery.setState({portraits: [portrait]})
  return portrait
}
test('only a new description gives the work a caption language for the narrator', async () => {
  const director = new TestDirector(readAiSettings('?language=de'))
  try {
    const job = director.flavor(unlabeled())
    await Promise.resolve()
    director.partial!({title: 'Radio'})
    expect(useGallery.getState().portraits[0].captionLanguage).toBeUndefined()
    director.partial!({description: 'Die ersten Worte'})
    expect(useGallery.getState().portraits[0].captionLanguage).toBe('de')
    director.flavorResult.resolve({description: 'Die ersten Worte.'})
    await job
    expect(useGallery.getState().portraits[0].captionLanguage).toBe('de')
  } finally {
    director.dispose()
  }
})
test('streamed labels never overwrite a subsequent manual edit', async () => {
  const director = new TestDirector(defaults)
  const portrait = unlabeled()
  const job = director.flavor(portrait)
  await Promise.resolve()
  director.partial?.({title: 'Streaming title'})
  expect(useGallery.getState().portraits[0].title).toBe('Streaming title')
  useGallery.getState().update(portrait.id, {
    title: 'My label',
    pending: false,
  })
  director.partial?.({
    title: 'Late stream',
    crop: {
      x: 0.2,
      y: 0.4,
      radius: 0.5,
    },
  })
  director.flavorResult.resolve({title: 'Late final'})
  await job
  expect(useGallery.getState().portraits[0].title).toBe('My label')
  expect(useGallery.getState().portraits[0].crop).toBeUndefined()
  director.dispose()
})
test('streamed artwork years are retained and invalid provider years are ignored', async () => {
  const director = new TestDirector(defaults)
  try {
    const job = director.flavor(unlabeled())
    await Promise.resolve()
    director.partial?.({year: 1924})
    expect(useGallery.getState().portraits[0].year).toBe(1924)
    director.partial?.({year: 1924.5})
    expect(useGallery.getState().portraits[0].year).toBe(1924)
    director.partial?.({year: Infinity})
    expect(useGallery.getState().portraits[0].year).toBe(1924)
    director.flavorResult.resolve({year: 1925})
    await job
    expect(useGallery.getState().portraits[0].year).toBe(1925)
  } finally {
    director.dispose()
  }
})
test('?request_minimum_time keeps a flavor text that came back early pending until the time has passed', async () => {
  const director = new TestDirector({
    ...defaults,
    request_minimum_time: 0.1,
  })
  try {
    const start = performance.now()
    director.flavorResult.resolve({title: 'Cached'})
    const job = director.flavor(unlabeled())
    await Bun.sleep(30)
    expect(useGallery.getState().portraits[0].pending).toBe(true)
    await job
    expect(performance.now() - start).toBeGreaterThanOrEqual(95)
    expect(useGallery.getState().portraits[0]).toMatchObject({
      pending: false,
      title: 'Cached',
    })
  } finally {
    director.dispose()
  }
})
for (const ai of [true, false]) {
  test(`?request_minimum_time ${ai ? 'holds back the image model’s result' : 'leaves a local fusion as fast as it is'}`, async () => {
    const director = new TestDirector({
      ...defaults,
      ai,
      request_minimum_time: 0.1,
    })
    try {
      const start = performance.now()
      const fused = new Blob(['result'], {type: 'image/webp'})
      director.result.resolve(fused)
      await director.fuse('a', 'b')
      const elapsed = performance.now() - start
      expect(useGallery.getState().portraits[0].source).toBe(fused)
      if (ai) {
        expect(elapsed).toBeGreaterThanOrEqual(95)
      } else {
        expect(elapsed).toBeLessThan(95)
      }
    } finally {
      director.dispose()
    }
  })
}
test('obsolete fusion cleanup cannot cancel its replacement', async () => {
  const old = new TestDirector({
    ...defaults,
    ai: false,
  })
  const obsolete = old.fuse('a', 'b')
  old.dispose()
  const replacement = new TestDirector({
    ...defaults,
    ai: false,
  })
  try {
    const job = replacement.fuse('a', 'b')
    old.result.resolve(new Blob(['obsolete'], {type: 'image/webp'}))
    await obsolete
    expect(useGallery.getState().portraits[0].fusing).toBe(true)
    expect(useGallery.getState().portraits[1].reserved).toBe(true)
    const fused = new Blob(['replacement'], {type: 'image/webp'})
    replacement.result.resolve(fused)
    await job
    expect(useGallery.getState().portraits.map(p => p.source)).toEqual([fused])
  } finally {
    replacement.dispose()
  }
})
test('disposing a different director does not release another director’s label or fusion', async () => {
  const owner = new TestDirector(defaults)
  const unrelated = new TestDirector(defaults)
  const job = owner.fuse('a', 'b')
  unrelated.dispose()
  expect(useGallery.getState().portraits[0].fusing).toBe(true)
  owner.result.reject(new Error('test'))
  await job
  owner.dispose()
})
test('a thrown item fuses with the hung portrait and leaves the collection size alone', async () => {
  useGallery.getState().update('a', {captionLanguage: 'it'})
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  const job = director.fuseItem('a', apple)
  expect(useGallery.getState().portraits[0].fusing).toBe(true)
  const [work, photograph] = await director.recipe!.images()
  expect(work).toBe(a)
  expect(await (photograph as Blob).text()).toBe('apple')
  const fused = new Blob(['result'], {type: 'image/webp'})
  director.result.resolve(fused)
  await job
  const portraits = useGallery.getState().portraits
  expect(portraits).toHaveLength(2)
  expect(portraits[0]).toMatchObject({
    id: 'a',
    source: fused,
    fusing: false,
    hung: false,
  })
  // A new work, which tells nothing of what the hung portrait was called or told until its flavor text is written, only the year it was made in.
  for (const key of ['title', 'creator', 'description', 'captionLanguage', 'narration', 'portfolioTitle'] as const) {
    expect(portraits[0][key]).toBeUndefined()
  }
  expect(portraits[0].year).toBe(Temporal.Now.plainDateISO().year)
  expect(portraits[1].source).toBe(b)
  director.dispose()
})
test('a thrown item cannot fuse with a loose, fusing or reserved portrait', async () => {
  const director = new TestDirector(defaults)
  await director.fuseItem('b', apple)
  expect(director.recipe).toBeUndefined()
  const job = director.fuseItem('a', apple)
  await director.fuseItem('a', apple)
  expect(useGallery.getState().portraits[0].fusionJob).toBeDefined()
  director.result.reject(new Error('Provider unavailable'))
  await job
  expect(useGallery.getState().portraits[0]).toMatchObject({
    source: a,
    fusing: false,
  })
  director.dispose()
})
test('a failing photograph releases the portrait', async () => {
  const director = new TestDirector(defaults)
  await director.fuseItem('a', {
    ...apple,
    ingredient: () => ({
      contributions: [
        {
          kind: 'image',
          image: Promise.reject(new Error('No GPU')),
        },
      ],
    }),
  })
  expect(useGallery.getState().portraits[0]).toMatchObject({
    source: a,
    fusing: false,
  })
  director.dispose()
})
test('a thrown orb contributes its prompt instead of a photograph, and its portal shows its contents in turn with the hung portrait’s image', async () => {
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  try {
    const job = director.fuseItem('a', testOrb)
    expect(useGallery.getState().portraits[0].fusing).toBe(true)
    const recipe = director.recipe!
    expect(await recipe.images()).toEqual([a])
    expect(recipe.promptRecipes).toEqual(['test'])
    // The orb’s contents only fill the portal, tinted in its glow, and nothing of them goes to the image model.
    const {spec} = director.opened[0]
    expect(spec).toMatchObject({
      color: hsl.integer(295, 100, 50.6),
      latches: ['charge', 'charge'],
    })
    expect(spec.looks).toEqual([{source: a}, spookOrb.contents])
    expect(spec.looks[1]).toBe(spookOrb.contents)
    const fused = new Blob(['spooky'], {type: 'image/webp'})
    director.result.resolve(fused)
    await job
    const [portrait] = useGallery.getState().portraits
    expect(portrait).toMatchObject({
      id: 'a',
      source: fused,
      fusing: false,
      hung: false,
    })
    expect(portrait.title).toBeUndefined()
    expect(portrait.description).toBeUndefined()
  } finally {
    director.dispose()
  }
})
test('generated image admission failure preserves both originals', async () => {
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  try {
    const job = director.fuse('a', 'b')
    director.result.resolve(new Blob([new Uint8Array(25_000_001)], {type: 'image/webp'}))
    await job
    expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
    expect(useGallery.getState().portraits.some(p => p.fusing || p.reserved)).toBe(false)
  } finally {
    director.dispose()
  }
})
const brief: FusionTiming = {
  rhythm: fusionTiming.rhythm,
  intro: 0.02,
  lull: 0.02,
  image: 0.04,
  imageLead: 0,
  imageFadeout: 0.0096,
  imageGap: 0,
  minimum: 0.15,
  climax: 0.05,
  delivery: 0.02,
  vanish: 0.03,
  fizzle: 0.05,
}
const sleep = (seconds: number) => new Promise(resolve => setTimeout(resolve, seconds * 1000))
/** Waits for the singularity a fusion of this timing opens with to burst, before which the player can’t break it off yet. */
const burst = (timing: FusionTiming) => sleep(introSeconds(implosion, timing) + 0.005)
test('the result flips out of the portal as a loose portrait, no sooner than the fusion’s minimum and climax, its X-ray painted ahead from then on', async () => {
  using foresee = spyOn(xrayEngine, 'foresee')
  const director = new TestDirector({
    ...defaults,
    ai: false,
  }, brief)
  try {
    const {rotation} = useGallery.getState().portraits[0]
    const job = director.fuse('a', 'b')
    const fused = new Blob(['result'], {type: 'image/webp'})
    director.result.resolve(fused)
    await sleep(0.1)
    // The image is in, but the portal brews on until its minimum.
    expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
    expect(director.opened[0].outcome).toEqual({
      kind: 'success',
      at: brief.minimum,
    })
    await job
    const [fusion] = director.opened
    expect(fusion.elapsed()).toBeGreaterThanOrEqual(brief.minimum + brief.climax)
    expect(fusion.emergedAt).toBeDefined()
    const [portrait] = useGallery.getState().portraits
    expect(portrait).toMatchObject({
      id: 'a',
      source: fused,
      hung: false,
      wallId: undefined,
      position: fusion.frame.center,
      rotation,
    })
    expect(portrait.velocity?.[1]).toBeGreaterThan(3)
    expect(vec3.length(portrait.spin!)).toBeGreaterThan(5)
    // Where the AI paints X-rays, the result’s is painted from now on, before the player can pick it up or hang it.
    expect(foresee.mock.calls).toEqual([[fused, portrait.width, portrait.height]])
    // The portal delivers the result and vanishes before it closes.
    expect(fusion.closed).toBe(false)
    await sleep(vanished(brief) + 0.12)
    expect(fusion.closed).toBe(true)
  } finally {
    director.dispose()
  }
})
test('whatever the player carries when the result flips out stays in hand', async () => {
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  try {
    const job = director.fuse('a', 'b')
    useGallery.setState({held: 'prop-apple'})
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
    await job
    expect(useGallery.getState().portraits).toHaveLength(1)
    expect(useGallery.getState().held).toBe('prop-apple')
  } finally {
    director.dispose()
  }
})
test('a failure shows once the fusion fizzled out after its intro, without waiting for the minimum, then releases both originals', async () => {
  const director = new TestDirector(defaults, brief)
  try {
    const job = director.fuse('a', 'b')
    director.result.reject(new Error('Provider unavailable'))
    await sleep(0.01)
    expect(useGallery.getState().portraits.find(p => p.id === 'a')?.fusing).toBe(true)
    expect(director.opened[0].outcome).toEqual({
      kind: 'failure',
      at: brief.intro,
    })
    // It has fizzled out before a result would even have been due.
    await sleep(brief.minimum - director.opened[0].elapsed())
    expect(director.opened[0].closed).toBe(true)
    await job
    expect(director.opened[0].elapsed()).toBeGreaterThanOrEqual(brief.intro + brief.fizzle)
    expect(director.opened[0].closed).toBe(true)
    expect(useGallery.getState().portraits.some(p => p.fusing || p.reserved)).toBe(false)
    expect(useGallery.getState().notice).toContain('did not finish')
  } finally {
    director.dispose()
  }
})
test('jumping into the portal breaks the fusion off with a notice at once, gives up on the image and fails like a fusion that went wrong', async () => {
  const director = new TestDirector(defaults, brief)
  try {
    const job = director.fuse('a', 'b')
    await sleep(0.03)
    const [fusion] = director.opened
    expect(fusion.cancel()).toBe(true)
    expect(director.signal?.aborted).toBe(true)
    expect(useGallery.getState().notice).toBe('You canceled the fusion. Both originals are still here.')
    // It fails as the next turn of the images begins, without waiting for the minimum.
    expect(fusion.outcome).toEqual({
      kind: 'failure',
      at: nextTurn(fusion.canceledAt!, brief),
    })
    // The image model never answers, and the fusion doesn’t wait for it.
    await job
    expect(fusion.closed).toBe(true)
    expect(fusion.elapsed()).toBeGreaterThanOrEqual(fusion.outcome!.at + brief.fizzle)
    expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
    expect(useGallery.getState().portraits.some(p => p.fusing || p.reserved)).toBe(false)
    expect(useGallery.getState().notice).toBe('You canceled the fusion. Both originals are still here.')
  } finally {
    director.dispose()
  }
})
test('broken off while its result is being made ready, the fusion keeps the original instead', async () => {
  const director = new TestDirector({
    ...defaults,
    ai: false,
  }, brief)
  try {
    director.hold = () => ({
      ready: sleep(0.06),
      release: () => {},
    })
    const job = director.fuse('a', 'b')
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
    await sleep(0.03)
    const [fusion] = director.opened
    // The image is in, but not decoded yet.
    expect(fusion.outcome).toBeUndefined()
    expect(fusion.cancel()).toBe(true)
    await job
    expect(fusion.emergedAt).toBeUndefined()
    expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
  } finally {
    director.dispose()
  }
})
test('a result made at once, like a local one without AI, can still be broken off until its climax begins, which keeps the original and hands the orb back', async () => {
  // Its climax is far off, however long the result takes to come in.
  const director = new TestDirector({
    ...defaults,
    ai: false,
  }, {
    ...brief,
    minimum: 30,
  })
  try {
    const job = director.fuseItem('a', testOrb)
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
    const [fusion] = director.opened
    while (!fusion.outcome) {
      await sleep(0.01)
    }
    // The result is in, but its climax is still due.
    expect(fusion.outcome.kind).toBe('success')
    expect(fusion.elapsed()).toBeLessThan(fusion.outcome.at)
    await burst(fusion.timing)
    expect(fusion.cancel()).toBe(true)
    expect(useGallery.getState().notice).toBe('You canceled the fusion. The original is still here.')
    await job
    expect(fusion.emergedAt).toBeUndefined()
    expect(useGallery.getState().portraits.find(p => p.id === 'a')?.source).toBe(a)
    expect(useGallery.getState().portraits.some(p => p.fusing || p.reserved)).toBe(false)
    expect(useGallery.getState().consumed).not.toContain(testOrb.id)
    expect(useGallery.getState().notice).toBe('You canceled the fusion. The original is still here.')
  } finally {
    director.dispose()
  }
})
test('the result wears the frame a thrown ingredient contributed wherever it arrives, and without one that of the room it arrives in, rolled as the portal opens', async () => {
  const items: Array<[ThrownItem, PortraitFrameId | undefined]> = [[framing(testOrb, 'tramp'), 'tramp'], [framing(apple, 'coffer'), 'coffer'], [testOrb, undefined], [apple, undefined]]
  for (const [item, frame] of items) {
    useGallery.setState(original, true)
    useGallery.setState({
      sound: false,
      portraits: [{
        ...original.portraits[0],
        id: 'a',
        source: a,
        hung: true,
      }],
    })
    const {position} = useGallery.getState().portraits[0]
    const director = new TestDirector({
      ...defaults,
      ai: false,
    })
    try {
      const job = director.fuseItem('a', item)
      // Known long before the result, so the portal can have it ready.
      const [fusion] = director.opened
      const expected = frame ?? arrivalFrame(fusion.frame.center, position, 'a', environmentSeed)
      expect(fusion.resultFrame).toBe(expected)
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      const result = useGallery.getState().portraits.find(p => p.id === 'a')!
      expect(result.source).not.toBe(a)
      expect(result.frame).toBe(expected)
    } finally {
      director.dispose()
    }
  }
})
test('the result is on the canvas material a thrown item contributed, decided as the portal opens, unless ?new_canvas_material says otherwise, and keeps the hung work’s own without one, native or imported', async () => {
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location')
  const frosty = finishing(testOrb, 'diamond-dust')
  const cases: Array<[string, ThrownItem, Partial<Portrait>, CanvasMaterialId | undefined]> = [
    ['', frosty, {}, 'diamond-dust'],
    ['new_canvas_material=wax', frosty, {}, 'wax'],
    ['', frosty, {
      imported: true,
      canvasMaterial: 'linen',
    }, 'diamond-dust'],
    ['', testOrb, {
      imported: true,
      canvasMaterial: 'linen',
    }, 'linen'],
    ['canvas_material=linen', testOrb, {canvasMaterial: 'linen'}, 'linen'],
    ['new_canvas_material=wax', testOrb, {canvasMaterial: 'linen'}, 'wax'],
    ['', testOrb, {}, undefined],
    // Nothing to fuse, but the finish still goes on.
    ['', finishing(clearOrb, 'diamond-dust'), {}, 'diamond-dust'],
  ]
  try {
    for (const [query, item, work, expected] of cases) {
      Object.defineProperty(globalThis, 'location', {
        configurable: true,
        value: new URL(`https://slop.gallery/?${query}`),
      })
      useGallery.setState(original, true)
      useGallery.setState({
        sound: false,
        portraits: [{
          ...original.portraits[0],
          ...work,
          id: 'a',
          source: a,
          hung: true,
        }],
      })
      const director = new TestDirector({
        ...defaults,
        ai: false,
      })
      try {
        const job = director.fuseItem('a', item)
        const [fusion] = director.opened
        expect(fusion.resultCanvasMaterial).toBe(expected)
        director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
        await job
        expect(useGallery.getState().portraits.find(p => p.id === 'a')?.canvasMaterial).toBe(expected)
      } finally {
        director.dispose()
      }
    }
  } finally {
    if (location) {
      Object.defineProperty(globalThis, 'location', location)
    } else {
      Reflect.deleteProperty(globalThis, 'location')
    }
  }
})
test('the result keeps the hung work’s values for shader parameters of its canvas material, unless another canvas material takes over', async () => {
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location')
  const tiled: Partial<Portrait> = {
    canvasMaterial: 'azulejo',
    canvasParameters: {scale: 2},
  }
  const cases: Array<[string, ThrownItem, Partial<Portrait>, Portrait['canvasParameters']]> = [
    ['', testOrb, tiled, {scale: 2}],
    ['new_canvas_material=azulejo', testOrb, tiled, {scale: 2}],
    ['new_canvas_material=wax', testOrb, tiled, undefined],
    ['', finishing(testOrb, 'diamond-dust'), tiled, undefined],
    ['', testOrb, {canvasMaterial: 'azulejo'}, undefined],
  ]
  try {
    for (const [query, item, work, expected] of cases) {
      Object.defineProperty(globalThis, 'location', {
        configurable: true,
        value: new URL(`https://slop.gallery/?${query}`),
      })
      useGallery.setState(original, true)
      useGallery.setState({
        sound: false,
        portraits: [{
          ...original.portraits[0],
          ...work,
          id: 'a',
          source: a,
          hung: true,
        }],
      })
      const director = new TestDirector({
        ...defaults,
        ai: false,
      })
      try {
        const job = director.fuseItem('a', item)
        const [fusion] = director.opened
        expect([query, fusion.resultCanvasParameters]).toEqual([query, expected])
        director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
        await job
        expect([query, useGallery.getState().portraits.find(p => p.id === 'a')?.canvasParameters]).toEqual([query, expected])
      } finally {
        director.dispose()
      }
    }
  } finally {
    if (location) {
      Object.defineProperty(globalThis, 'location', location)
    } else {
      Reflect.deleteProperty(globalThis, 'location')
    }
  }
})
test('a success uses up a thrown orb, but not one the player caught again, nor anything else thrown', async () => {
  for (const [item, held, consumed] of [[testOrb, null, ['prop-orb-test']], [testOrb, 'prop-orb-test', []], [apple, null, []]] as const) {
    useGallery.setState({
      consumed: [],
      held,
    })
    useGallery.getState().update('a', {hung: true})
    const director = new TestDirector({
      ...defaults,
      ai: false,
    })
    try {
      const job = director.fuseItem('a', item)
      expect(director.opened.at(-1)!.spec.partner).toEqual({
        kind: 'item',
        id: item.id,
        consumed: item === testOrb,
      })
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      expect(useGallery.getState().consumed).toEqual(consumed)
    } finally {
      director.dispose()
    }
  }
})
/** an orb like a themed one, whose success leaves its clear glass */
const filledOrb: ThrownItem = {
  ...testOrb,
  remains: transparentOrb,
}
test('the remains of a thrown orb enter the world in the portal’s middle as it opens and stay once the success used the orb up', async () => {
  useGallery.setState({
    consumed: [],
    remains: [],
  })
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  try {
    const job = director.fuseItem('a', filledOrb)
    const [fusion] = director.opened
    const id = fusion.spec.partner.remains!
    expect(id).toStartWith('prop-orb-test-remains-')
    expect(useGallery.getState().remains).toEqual([
      {
        id,
        orb: transparentOrb,
        position: fusion.frame.center,
      },
    ])
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
    await job
    expect(useGallery.getState().consumed).toEqual(['prop-orb-test'])
    expect(useGallery.getState().remains.map(remains => remains.id)).toEqual([id])
    // Another orb’s remains are a prop of their own.
    useGallery.getState().update('a', {hung: true})
    const next = director.fuseItem('a', {
      ...filledOrb,
      id: 'prop-orb-test-2',
    })
    expect(director.opened[1].spec.partner.remains).not.toBe(id)
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
    await next
    expect(useGallery.getState().remains).toHaveLength(2)
  } finally {
    director.dispose()
  }
})
const remainsEndings = {
  'a failed fusion': (director: TestDirector) => director.result.reject(new Error('Provider unavailable')),
  'a fusion broken off': async (director: TestDirector) => {
    await burst(brief)
    expect(director.opened[0].cancel()).toBe(true)
  },
  'a success whose orb the player caught again': (director: TestDirector) => {
    useGallery.setState({held: filledOrb.id})
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
  },
  'a fusion whose director is disposed': (director: TestDirector) => {
    director.dispose()
    director.result.resolve(new Blob(['late'], {type: 'image/webp'}))
  },
}
for (const [ending, end] of Object.entries(remainsEndings)) {
  test(`${ending} leaves no remains of the orb`, async () => {
    useGallery.setState({
      consumed: [],
      remains: [],
      held: null,
    })
    const director = new TestDirector(defaults, brief)
    const job = director.fuseItem('a', filledOrb)
    expect(useGallery.getState().remains).toHaveLength(1)
    await end(director)
    await job
    expect(useGallery.getState().consumed).toEqual([])
    expect(useGallery.getState().remains).toEqual([])
    director.dispose()
  })
}
test('an item without remains, or one a success doesn’t use up, leaves none', async () => {
  for (const item of [testOrb, {
    ...apple,
    remains: transparentOrb,
  }]) {
    useGallery.setState({remains: []})
    useGallery.getState().update('a', {hung: true})
    const director = new TestDirector({
      ...defaults,
      ai: false,
    })
    try {
      const job = director.fuseItem('a', item)
      expect(director.opened[0].spec.partner.remains).toBeUndefined()
      expect(useGallery.getState().remains).toEqual([])
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      expect(useGallery.getState().remains).toEqual([])
    } finally {
      director.dispose()
    }
  }
})
for (const ending of ['failed', 'broken off']) {
  test(`a ${ending} fusion leaves the orb in the world`, async () => {
    const director = new TestDirector(defaults, brief)
    try {
      const job = director.fuseItem('a', testOrb)
      if (ending === 'failed') {
        director.result.reject(new Error('Provider unavailable'))
      } else {
        await burst(brief)
        expect(director.opened[0].cancel()).toBe(true)
      }
      await job
      expect(useGallery.getState().consumed).toEqual([])
      expect(useGallery.getState().portraits[0].source).toBe(a)
    } finally {
      director.dispose()
    }
  })
}
for (const ai of [false, true]) {
  test(`an item without any contribution leaves only the hung portrait’s image, so no image model is asked${ai ? ', even with AI' : ''} and the portrait itself comes back out of the portal, framed by the room it arrives in`, async () => {
    const before = useGallery.getState().portraits[0]
    useGallery.getState().update('a', {
      // the Halloween Orb’s, which no room wears
      frame: 'trickortreat',
      narration: {audio: '/narration.opus'},
    })
    useGallery.setState({consumed: []})
    const director = new TestDirector(ai ? defaults : {
      ...defaults,
      ai: false,
    }, brief)
    try {
      const job = director.fuseItem('a', clearOrb)
      const [fusion] = director.opened
      // The portal shows the hung portrait alone, in its own colors.
      expect(fusion.spec.looks).toEqual([{source: a}])
      expect(fusion.spec.color).toBeUndefined()
      expect(useGallery.getState().notice).toBe('')
      await job
      expect(director.recipe).toBeUndefined()
      // The fusion still plays out in full.
      expect(fusion.outcome?.kind).toBe('success')
      expect(fusion.result?.source).toBe(a)
      expect(fusion.emergedAt).toBeGreaterThanOrEqual(brief.minimum + brief.climax)
      const portrait = useGallery.getState().portraits.find(p => p.id === 'a')!
      expect(portrait).toMatchObject({
        source: a,
        width: before.width,
        height: before.height,
        title: before.title,
        creator: before.creator,
        description: before.description,
        portfolioTitle: before.portfolioTitle,
        narration: {audio: '/narration.opus'},
        hung: false,
        fusing: false,
        position: fusion.frame.center,
      })
      expect(portrait.frame).toBe(arrivalFrame(portrait.position, before.position, 'a', environmentSeed))
      expect(portrait.frame).not.toBe('trickortreat')
      expect(useGallery.getState().consumed).toEqual(['prop-orb-clear'])
      expect(useGallery.getState().notice).toBe('')
    } finally {
      director.dispose()
    }
  })
}
test('disposing the director closes its fusions at once', async () => {
  const director = new TestDirector(defaults, brief)
  const job = director.fuse('a', 'b')
  director.dispose()
  const [fusion] = director.opened
  expect(fusion.closed).toBe(true)
  expect(fusion.outcome?.kind).toBe('abort')
  director.result.resolve(new Blob(['late'], {type: 'image/webp'}))
  await job
  expect(useGallery.getState().portraits.map(p => p.source)).toEqual([a, b])
})
/** the requests posted to webhooks, which all answer 204 */
let posted: Array<{
  form: FormData
  url: string
}> = []
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined
const mockWebhooks = (status = 204) => {
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL, init?: RequestInit) => {
    posted.push({
      url: input instanceof Request ? input.url : String(input),
      form: init!.body as FormData,
    })
    return new Response(null, {status})
  }) as typeof fetch)
}
afterEach(() => {
  fetchSpy?.mockRestore()
  fetchSpy = undefined
  posted = []
})
/** Resolves once every promise queued so far, like a post after the result flipped out, has settled. */
const settle = () => new Promise(resolve => setTimeout(resolve, 10))
const makings: Record<FusionMaking, {
  ai?: boolean
  ingredients: Array<string>
  start: (director: TestDirector) => Promise<void>
}> = {
  ai: {
    ai: true,
    ingredients: ['a', 'b'],
    start: director => director.fuse('a', 'b'),
  },
  collage: {
    ingredients: ['a', 'b'],
    start: director => director.fuse('a', 'b'),
  },
  mood: {
    ingredients: ['a', 'Test Orb'],
    start: director => director.fuseItem('a', testOrb),
  },
  unchanged: {
    ingredients: ['a', 'Clear Orb'],
    start: director => director.fuseItem('a', clearOrb),
  },
}
for (const [making, {ai = false, ingredients, start}] of Object.entries(makings) as Array<[FusionMaking, typeof makings[FusionMaking]]>) {
  for (const results of [false, true, 'all'] as const) {
    const shares = results === 'all' || results && (making === 'ai' || making === 'collage')
    test(`?download${results === true ? '' : `=${results}`} and ?webhook${results === true ? '' : `=${results}`} ${shares ? 'share' : 'leave out'} a result made by ${making}`, async () => {
      mockWebhooks()
      useGallery.setState(state => ({portraits: state.portraits.map(p => ({
        ...p,
        title: p.id,
      }))}))
      const director = new TestDirector(ai ? defaults : {
        ...defaults,
        ai: false,
      })
      director.downloads = results
      director.webhook = results
      try {
        const job = start(director)
        director.result.resolve(new Blob([making], {type: 'image/webp'}))
        await job
        await settle()
        const {source} = useGallery.getState().portraits.find(p => p.id === 'a')!
        if (!shares) {
          expect(director.saved).toEqual([])
          expect(posted).toEqual([])
          return
        }
        expect(director.saved).toHaveLength(1)
        const [[webp, fileName]] = director.saved
        expect(webp).toBe(source as Blob)
        expect(fileName).toMatch(new RegExp(String.raw`^gallery-fusion-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-${making}\.webp$`, 'u'))
        expect(posted).toHaveLength(1)
        const [{url, form}] = posted
        expect(url).toBe('https://hooks.test/fusion')
        const posting = form.get('file') as File
        expect(posting.name).toBe(fileName)
        expect(await posting.text()).toBe(await webp.text())
        expect(form.get('making')).toBe(making)
        expect(form.get('world')).toBe('gallery')
        expect(Temporal.Instant.from(form.get('fused_at') as string).epochMilliseconds).toBeLessThanOrEqual(Date.now())
        expect(form.getAll('ingredient')).toEqual(ingredients)
      } finally {
        director.dispose()
      }
    })
  }
}
test('?download and ?webhook pick results each on their own, and ?webhook posts nothing without an endpoint', async () => {
  mockWebhooks()
  for (const [downloads, webhook, endpoint, saves, posts] of [[true, false, 'https://hooks.test/fusion', 1, 0], [false, true, 'https://hooks.test/fusion', 0, 1], [false, 'all', undefined, 0, 0], ['all', true, undefined, 1, 0]] as const) {
    useGallery.setState(original, true)
    useGallery.setState({
      sound: false,
      portraits: original.portraits.slice(0, 2).map((p, i) => ({
        ...p,
        id: i ? 'b' : 'a',
        source: i ? b : a,
        hung: !i,
        wallId: i ? undefined : p.wallId,
      })),
    })
    posted = []
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    const director = new TestDirector({
      ...defaults,
      ai: false,
    })
    director.downloads = downloads
    director.webhook = webhook
    director.webhookEndpoint = endpoint
    try {
      const job = director.fuse('a', 'b')
      director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
      await job
      await settle()
      expect(director.saved).toHaveLength(saves)
      expect(posted).toHaveLength(posts)
      expect(warn.mock.calls.some(([message]) => String(message).includes('?webhook_endpoint'))).toBe(Boolean(webhook) && !endpoint)
    } finally {
      warn.mockRestore()
      director.dispose()
    }
  }
})
test('a webhook that turns the result down only warns, and the download still happens', async () => {
  mockWebhooks(500)
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  const director = new TestDirector({
    ...defaults,
    ai: false,
  })
  director.downloads = true
  director.webhook = true
  try {
    const job = director.fuse('a', 'b')
    director.result.resolve(new Blob(['result'], {type: 'image/webp'}))
    await job
    await settle()
    expect(director.saved).toHaveLength(1)
    expect(posted).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][1])).toContain('500')
  } finally {
    warn.mockRestore()
    director.dispose()
  }
})
test('a failed fusion shares nothing, even with ?download=all and ?webhook=all', async () => {
  mockWebhooks()
  const director = new TestDirector(defaults)
  director.downloads = 'all'
  director.webhook = 'all'
  try {
    const job = director.fuse('a', 'b')
    director.result.reject(new Error('Provider unavailable'))
    await job
    await settle()
    expect(director.saved).toEqual([])
    expect(posted).toEqual([])
  } finally {
    director.dispose()
  }
})
