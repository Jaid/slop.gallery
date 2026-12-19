import type {GhostReading} from '../../src/canvas_materials/lib/ghostMap.worker.ts'
import type {GalleryRenderer as Renderer} from '../../src/lib/rendering/GalleryRenderer.ts'
import type {Object3D, PlaneGeometry} from 'three/webgpu'

import {afterEach, describe, expect, spyOn, test} from 'bun:test'

import {BufferGeometry, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Scene, Texture} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import * as ghostMaps from '../../src/canvas_materials/lib/ghostMapWorker.ts'
import ResultRehearsal from '../../src/components/FusionPortal/ResultRehearsal.ts'
import {portraitFrame} from '../../src/frames/index.ts'
import Fusion from '../../src/lib/gallery/fusion/Fusion.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {spareCanvasMaterial, takeCanvasMaterial} from '../../src/lib/gallery/preparation/canvasMaterial.ts'
import {GalleryRenderer} from '../../src/lib/rendering/GalleryRenderer.ts'

/** an image of 512 × 256 pixels, as the artworks’ textures hold them */
const artwork = () => new Texture(Object.assign(new EventTarget, {
  width: 512,
  height: 256,
}) as unknown as HTMLCanvasElement)
const work = {
  id: 'work',
  position: [2, 2.4, -5] as [number, number, number],
  rotation: Math.PI / 2,
  width: 1.2,
  height: 1.6,
}
const frame = portalFrame(work, {
  floor: 0,
  room: 8,
  sides: [6, 6],
})
const openFusion = () => new Fusion({
  work,
  partner: {
    kind: 'item',
    id: 'prop',
  },
  looks: [{source: 'work.jxl'}],
  latches: ['charge', 'charge'],
  effects: [],
}, {
  frame,
  rehearsed: true,
  reserveFrame: () => ({
    geometry: new BufferGeometry,
    release() {},
  }),
})
/** a ghost map’s reading, which the test hands out once it likes */
const pendingGhosts = () => {
  const reading = Promise.withResolvers<GhostReading>()
  const spy = spyOn(ghostMaps, 'readingOf').mockReturnValue(reading.promise)
  return {
    reading,
    [Symbol.dispose]: () => spy.mockRestore(),
  }
}
const ghosts: GhostReading = {
  levels: Uint8Array.of(200),
  width: 1,
  height: 1,
}
const flush = () => new Promise(resolve => setTimeout(resolve, 0))
/** Lets the rehearsal take in `frames` frames from `elapsed` seconds into its fusion on, a part a frame. */
const step = (rehearsal: ResultRehearsal, elapsed: number, frames = 4) => {
  for (let index = 0; index < frames; index++) {
    rehearsal.update(elapsed + index / 100)
  }
}
/** a renderer that tells drawn whatever the test lets draw */
const watching = () => {
  const watched = new Set<object>
  const drawn = new Set<object>
  const renderer = {
    compiled: (object: object) => watched.has(object) && drawn.has(object),
    watch: (object: object) => {
      watched.add(object)
      drawn.delete(object)
      return () => watched.delete(object)
    },
  } as unknown as Renderer
  return {
    drawn,
    renderer,
    watched,
  }
}
const renderers: Array<GalleryRenderer> = []
afterEach(() => {
  for (const renderer of renderers.splice(0)) {
    ;(renderer as unknown as {untrackLoading: () => void}).untrackLoading()
  }
})
describe('canvas materials', () => {
  test('a material settles once it made everything of its image and its maps, the haunted one once its ghost map is read, one without anything to make at once', async () => {
    using pending = pendingGhosts()
    const map = new Blob(['ghosts'])
    const haunted = canvasMaterials.haunted.createMaterial(artwork(), {
      width: 2,
      height: 1,
    }, {}, {ghost: map})
    let settled = false
    const settling = canvasMaterials.haunted.settled(haunted).then(() => {
      settled = true
    })
    await flush()
    expect(settled).toBe(false)
    pending.reading.resolve(ghosts)
    await settling
    expect(settled).toBe(true)
    const linen = canvasMaterials.linen.createMaterial(artwork(), {
      width: 2,
      height: 1,
    })
    await canvasMaterials.linen.settled(linen)
    // So does one whose map can’t be read, which shows without it.
    const warning = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      pending.reading.reject(new Error('unreadable'))
      const broken = canvasMaterials.haunted.createMaterial(artwork(), {
        width: 2,
        height: 1,
      }, {}, {ghost: new Blob(['broken'])})
      await canvasMaterials.haunted.settled(broken)
      broken.dispose()
    } finally {
      warning.mockRestore()
    }
    for (const material of [haunted, linen]) {
      material.dispose()
    }
  })
  test('a material drawn ahead goes to the one work showing the very same image, size, values and maps, until it is taken back', () => {
    const map = artwork()
    const maps = {ghost: new Blob(['ghosts'])}
    const look = {
      kind: 'haunted' as const,
      map,
      width: 1.2,
      height: 0.8,
      parameters: {},
      maps,
    }
    const material = new MeshBasicNodeMaterial
    spareCanvasMaterial(look, material)
    expect(takeCanvasMaterial({
      ...look,
      map: artwork(),
    })).toBeUndefined()
    expect(takeCanvasMaterial({
      ...look,
      width: 1.3,
    })).toBeUndefined()
    expect(takeCanvasMaterial({
      ...look,
      maps: {ghost: new Blob(['other ghosts'])},
    })).toBeUndefined()
    expect(takeCanvasMaterial({
      ...look,
      kind: 'linen',
    })).toBeUndefined()
    // Values left out are the material’s own, as an empty set of them is.
    expect(takeCanvasMaterial({
      ...look,
      parameters: undefined,
      maps: {...maps},
    })).toBe(material)
    expect(takeCanvasMaterial(look)).toBeUndefined()
    const withdraw = spareCanvasMaterial(look, material)
    expect(withdraw()).toBe(material)
    expect(withdraw()).toBeUndefined()
    expect(takeCanvasMaterial(look)).toBeUndefined()
  })
})
describe('gallery renderer', () => {
  test('tells once an object it watches draws in every pass of the frame scene that went through it since, disposed passes aside', () => {
    const renderer = new GalleryRenderer({canvas: {style: {}} as HTMLCanvasElement})
    renderers.push(renderer)
    const existing = new Set<object>
    const ready = new Set<object>
    const pipelines = {
      getForRender: (renderObject: object) => existing.add(renderObject),
      has: (renderObject: object) => existing.has(renderObject),
      isReady: (renderObject: object) => ready.has(renderObject),
      updateForRender(_renderObject: object) {},
    }
    Object.assign(renderer, {
      _currentRenderBundle: null,
      _nodes: {
        getForRender() {},
        nodeFrame: {frameId: 0},
      },
      _pipelines: pipelines,
    })
    ;(renderer as unknown as {compilePipelinesAsync: () => void}).compilePipelinesAsync()
    const scene = new Scene
    renderer.setFrameScene(scene)
    const mesh = new Mesh
    const pass = (camera = new PerspectiveCamera, from: Object3D = scene) => {
      const renderObject = {
        object: mesh,
        scene: from,
        camera,
        material: mesh.material,
      }
      pipelines.updateForRender(renderObject)
      return renderObject
    }
    expect(renderer.compiled(mesh)).toBe(false)
    pass()
    // Only from the watch on.
    const stop = renderer.watch(mesh)
    expect(renderer.compiled(mesh)).toBe(false)
    const view = pass()
    expect(renderer.compiled(mesh)).toBe(false)
    ready.add(view)
    expect(renderer.compiled(mesh)).toBe(true)
    const shadow = pass()
    expect(renderer.compiled(mesh)).toBe(false)
    // Another scene, like a studio’s, isn’t the frame’s.
    pass(new PerspectiveCamera, new Scene)
    existing.delete(shadow)
    expect(renderer.compiled(mesh)).toBe(true)
    // Watched anew, it waits for a pass again, like one after its textures changed.
    renderer.watch(mesh)
    expect(renderer.compiled(mesh)).toBe(false)
    ready.add(pass())
    expect(renderer.compiled(mesh)).toBe(true)
    stop()
    // An earlier watch stops nothing it no longer holds.
    expect(renderer.compiled(mesh)).toBe(true)
  })
})
describe('result rehearsal', () => {
  test('draws the frame and the canvas material from when the portal starts to brew, then the result, and tells the fusion once all of it draws, its canvas material settled, which keeps it brewing until then', async () => {
    using pending = pendingGhosts()
    const fusion = openFusion()
    fusion.resultFrame = 'glacier'
    fusion.resultCanvasMaterial = 'haunted'
    const textures = new Map<Blob | string, Texture>
    const texture = (source: Blob | string) => textures.getOrInsertComputed(source, artwork)
    const {drawn, renderer, watched} = watching()
    const rehearsal = new ResultRehearsal(fusion, texture, renderer)
    try {
      expect(rehearsal.root.scale.toArray()).toEqual([0, 0, 0])
      // Nothing through the intro.
      rehearsal.update(fusionTiming.intro - 0.1)
      expect(rehearsal.root.children).toHaveLength(0)
      // One part a frame.
      rehearsal.update(fusionTiming.intro)
      expect(rehearsal.root.children.map(child => child.name)).toEqual(['fusion-frame-rehearsal'])
      rehearsal.update(fusionTiming.intro + 0.01)
      expect(rehearsal.root.children.map(child => child.name)).toEqual(['fusion-frame-rehearsal', 'fusion-canvas-rehearsal'])
      const [sample] = rehearsal.root.children as Array<Mesh>
      expect(sample.material).toBe(portraitFrame('glacier').materials)
      const image = new Blob(['result'])
      const maps = {ghost: new Blob(['ghosts'])}
      const showing = fusion.succeed(image, {
        width: 0.9,
        height: 1.4,
        maps,
      })
      rehearsal.update(fusionTiming.intro + 1)
      expect(rehearsal.root.children).toHaveLength(3)
      rehearsal.update(fusionTiming.intro + 1.01)
      const [moulding, result] = rehearsal.root.children.slice(2) as [Mesh, Mesh<PlaneGeometry>]
      expect([moulding.name, result.name]).toEqual(['fusion-result-moulding', 'fusion-result-image'])
      expect(moulding.geometry).toBe(fusion.resultMoulding!)
      expect(result.geometry.parameters).toMatchObject({
        width: 0.9,
        height: 1.4,
      })
      // The moulding counts at once, the image only once its ghosts are in.
      expect(watched.has(moulding)).toBe(true)
      expect(watched.has(result)).toBe(false)
      drawn.add(moulding)
      pending.reading.resolve(ghosts)
      await flush()
      expect(watched.has(result)).toBe(true)
      rehearsal.update(fusionTiming.intro + 2)
      await flush()
      expect(fusion.outcome).toBeUndefined()
      drawn.add(result)
      rehearsal.update(fusionTiming.intro + 3)
      await flush()
      expect(fusion.outcome?.kind).toBe('success')
      // The work it flips out as takes the image’s material over as it is.
      const material = takeCanvasMaterial({
        kind: 'haunted',
        map: texture(image),
        width: 0.9,
        height: 1.4,
        maps,
      })
      expect(material).toBe(result.material as MeshBasicNodeMaterial)
      const disposing = spyOn(material!, 'dispose')
      fusion.emergedAt = fusion.elapsed()
      rehearsal.update(fusionTiming.intro + 4)
      expect(rehearsal.root.children).toHaveLength(0)
      expect(watched.size).toBe(0)
      rehearsal.dispose()
      expect(disposing).not.toHaveBeenCalled()
      material!.dispose()
      fusion.abort()
      await showing
    } finally {
      rehearsal.dispose()
      fusion.abort()
    }
  })
  test('a material nobody took over goes with the rehearsal, which stops drawing as the fusion fails', async () => {
    const fusion = openFusion()
    fusion.resultCanvasMaterial = 'linen'
    const rehearsal = new ResultRehearsal(fusion, artwork, watching().renderer)
    const showing = fusion.succeed(new Blob(['result']), {
      width: 1,
      height: 1,
    })
    step(rehearsal, fusionTiming.intro)
    const image = rehearsal.root.children.find(child => child.name === 'fusion-result-image') as Mesh
    const disposing = spyOn(image.material as MeshBasicNodeMaterial, 'dispose')
    fusion.abort()
    rehearsal.update(fusionTiming.intro + 0.1)
    expect(rehearsal.root.children).toHaveLength(0)
    rehearsal.dispose()
    expect(disposing).toHaveBeenCalledTimes(1)
    await showing
  })
  test('a flat result counts once its image and its moulding drew', async () => {
    const fusion = openFusion()
    const {drawn, renderer} = watching()
    const rehearsal = new ResultRehearsal(fusion, artwork, renderer)
    try {
      const showing = fusion.succeed(new Blob(['flat']), {
        width: 1,
        height: 1,
      })
      step(rehearsal, fusionTiming.intro)
      const image = rehearsal.root.children.find(child => child.name === 'fusion-result-image') as Mesh
      expect(image.material).toBeInstanceOf(MeshBasicNodeMaterial)
      drawn.add(image)
      rehearsal.update(fusionTiming.intro + 0.1)
      await flush()
      expect(fusion.outcome).toBeUndefined()
      drawn.add(rehearsal.root.children.find(child => child.name === 'fusion-result-moulding')!)
      rehearsal.update(fusionTiming.intro + 0.2)
      await flush()
      expect(fusion.outcome?.kind).toBe('success')
      fusion.abort()
      await showing
    } finally {
      rehearsal.dispose()
      fusion.abort()
    }
  })
})
