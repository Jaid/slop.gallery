import type {Avatar} from '../../src/components/FusionPortal/PortalLoading.ts'
import type {FusionOptions} from '../../src/lib/gallery/fusion/Fusion.ts'
import type {GalleryRenderer} from '../../src/lib/rendering/GalleryRenderer.ts'

import {afterEach, beforeEach, describe, expect, spyOn, test} from 'bun:test'

import {Mesh, Quaternion, Texture, Vector3} from 'three/webgpu'

import PortalLoading from '../../src/components/FusionPortal/PortalLoading.ts'
import PortalShow from '../../src/components/FusionPortal/PortalShow.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import Fusion, {openingPatience} from '../../src/lib/gallery/fusion/Fusion.ts'
import {implosion, introSeconds} from '../../src/lib/gallery/fusion/intro.ts'
import {satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import {circling, peeling} from '../../src/lib/gallery/fusion/overture.ts'
import Pigment from '../../src/lib/gallery/fusion/Pigment.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionPulse, fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import worldClock from '../../src/lib/worldClock.ts'

const work = {
  id: 'work',
  position: [2, 1.8, -5] as [number, number, number],
  rotation: Math.PI / 2,
  width: 1.2,
  height: 1.6,
}
const frame = portalFrame(work, {
  floor: 0,
  room: 8,
  sides: [6, 6],
})
let now = 0
let clock: {mockRestore: () => void}
beforeEach(() => {
  now = 50_000
  clock = spyOn(worldClock, 'now').mockImplementation(() => now)
})
afterEach(() => {
  clock.mockRestore()
})
const pass = (seconds: number) => {
  now += seconds * 1000
}
const open = (options: Partial<FusionOptions> = {awaited: true}) => new Fusion({
  work,
  partner: {
    kind: 'item',
    id: 'prop',
  },
  looks: [],
  latches: ['charge', 'charge'],
  effects: [],
}, {
  frame,
  ...options,
})
/** a renderer that tells drawn whatever the test lets draw */
const watching = () => {
  const watched = new Set<object>
  const drawn = new Set<object>
  return {
    drawn,
    watched,
    renderer: {
      compiled: (object: object) => watched.has(object) && drawn.has(object),
      watch(object: object) {
        watched.add(object)
        return () => watched.delete(object)
      },
    } as unknown as GalleryRenderer,
  }
}
describe('first beat', () => {
  test('falls right with the strike where no portal is awaited', () => {
    const fusion = open({})
    expect(fusion.begun).toBe(true)
    pass(0.5)
    expect(fusion.elapsed()).toBeCloseTo(0.5, 9)
    expect(fusion.sinceStrike()).toBeCloseTo(0.5, 9)
    fusion.abort()
  })
  test('falls a pulse after the strike if the portal has loaded by then, whenever it did', () => {
    expect(feel.overture).toBeCloseTo(fusionPulse, 12)
    for (const loaded of [0, 0.02, 0.9]) {
      const fusion = open()
      expect(fusion.begun).toBe(false)
      expect(fusion.elapsed()).toBeCloseTo(-feel.overture, 9)
      pass(loaded)
      fusion.begin()
      expect(fusion.begun).toBe(true)
      pass(0.4)
      // A second time changes nothing.
      fusion.begin()
      expect(fusion.elapsed()).toBeCloseTo(loaded + 0.4 - feel.overture, 9)
      fusion.abort()
    }
  })
  test('waits for a portal that still loads, its clock standing still where the paint starts to contract, and falls as soon as that is done', () => {
    const fusion = open()
    let last = fusion.elapsed()
    for (let since = 0; since < 4; since += 0.05) {
      pass(0.05)
      expect(fusion.elapsed()).toBeGreaterThanOrEqual(last)
      last = fusion.elapsed()
    }
    expect(last).toBeCloseTo(-feel.contraction, 9)
    expect(fusion.begun).toBe(false)
    // Nothing can break off what has not begun.
    expect(fusion.cancel()).toBe(false)
    fusion.begin()
    expect(fusion.elapsed()).toBeCloseTo(-feel.contraction, 9)
    pass(feel.contraction)
    expect(fusion.elapsed()).toBeCloseTo(0, 9)
    pass(introSeconds(implosion, fusionTiming) + 0.1)
    expect(fusion.cancel()).toBe(true)
    fusion.abort()
  })
  test('falls at the latest once the fusion has waited long enough, however little has loaded', () => {
    const fusion = open()
    pass(openingPatience - feel.contraction - 0.01)
    expect(fusion.begun).toBe(false)
    expect(fusion.elapsed()).toBeCloseTo(-feel.contraction, 9)
    pass(0.02)
    expect(fusion.begun).toBe(true)
    pass(feel.contraction + 1)
    expect(fusion.elapsed()).toBeCloseTo(1.01, 9)
    // The portal’s word comes too late to move it.
    fusion.begin()
    expect(fusion.elapsed()).toBeCloseTo(1.01, 9)
    fusion.abort()
  })
  test('counts the images still in the making, which show from then on, and shows nothing for one that fails', async () => {
    const fusion = open()
    const photograph = Promise.withResolvers<Blob>()
    const broken = Promise.withResolvers<Blob>()
    const done = [fusion.expectImage(photograph.promise), fusion.expectImage(broken.promise)]
    expect(fusion.pendingImages).toBe(2)
    const image = new Blob(['photograph'])
    photograph.resolve(image)
    broken.reject(new Error('out of film'))
    await Promise.all(done)
    expect(fusion.pendingImages).toBe(0)
    expect(fusion.spec.looks).toEqual([{source: image}])
    fusion.abort()
  })
})
test('before the first beat, nothing of the portal shows and what it will pull in stays where it was struck', () => {
  const orbit = {
    index: 1,
    phase: Math.PI,
    scale: 0.7,
    start: {
      position: new Vector3(2.2, 1.9, -5.1),
      quaternion: new Quaternion,
    },
  }
  for (const elapsed of [-8, -feel.overture, -feel.contraction, -0.001]) {
    expect(portalEnvelope(elapsed, undefined, undefined, fusionTiming, 2)).toMatchObject({
      flash: 0,
      light: 0,
      pulseStrength: 0,
      shadow: 0,
      size: 0,
      spin: 0,
    })
    const pose = satellitePose(frame, fusionTiming, orbit, elapsed, undefined, {
      position: new Vector3,
      quaternion: new Quaternion,
      scale: 0,
    })
    expect(pose.position.distanceTo(orbit.start.position)).toBe(0)
    expect(pose.scale).toBe(1)
  }
  expect(portalEnvelope(0.02, undefined, undefined, fusionTiming, 2).light).toBeGreaterThan(0)
})
describe('paint', () => {
  test('every stroke circles whole laps, so circling on repeats, and all of them are over there before they can contract', () => {
    const pigment = new Pigment
    const orbits = pigment.mesh.geometry.getAttribute('orbit')
    const laps = new Set<number>
    for (let index = 0; index < orbits.count; index++) {
      laps.add(orbits.getX(index))
      expect(orbits.getY(index)).toBeGreaterThan(0.15)
      expect(orbits.getY(index)).toBeLessThan(0.55)
    }
    expect(laps).toEqual(new Set([1, 2, 3]))
    expect(circling).toBe(fusionPulse)
    expect(peeling + feel.contraction).toBeLessThan(feel.overture)
    pigment.dispose()
  })
  test('covers nothing until its portal opens, lights up into the beat and is gone once the singularity has swallowed it', () => {
    const pigment = new Pigment
    expect(pigment.scale.toArray()).toEqual([0, 0, 0])
    pigment.place(frame)
    expect(pigment.scale.toArray()).toEqual([1, 1, 1])
    const glowAt = (elapsed: number) => {
      pigment.update(elapsed + feel.overture, elapsed, frame.center, {
        depth: 0,
        width: 1.2,
        height: 1.6,
        position: new Vector3(...work.position),
        quaternion: new Quaternion,
        struck: [0, 0],
      })
      return pigment.glow
    }
    expect(glowAt(-feel.overture)).toBe(0)
    const circlingGlow = glowAt(-feel.contraction)
    expect(circlingGlow).toBeGreaterThan(0)
    expect(glowAt(0)).toBeGreaterThan(4 * circlingGlow)
    expect(pigment.visible).toBe(true)
    expect(glowAt(0.5)).toBe(0)
    expect(pigment.visible).toBe(false)
    // Sought back, it is all there again.
    expect(glowAt(-feel.contraction)).toBe(circlingGlow)
    pigment.dispose()
  })
})
describe('portal loading', () => {
  test('takes every part to draw and every avatar to have drawn a frame before', () => {
    const visuals = new PortalVisuals
    const {drawn, renderer, watched} = watching()
    const loading = new PortalLoading(visuals, renderer)
    const parts: Array<Mesh> = []
    visuals.root.traverse(part => {
      if (part instanceof Mesh && part !== visuals.ripple) {
        parts.push(part as Mesh)
      }
    })
    expect(watched).toEqual(new Set(parts))
    for (const part of [...visuals.trails.flatMap(trail => trail.children), visuals.inhalation, visuals.pigment.mesh, ...visuals.core.children, ...visuals.tethers]) {
      expect(watched.has(part)).toBe(true)
    }
    const avatar: Avatar = {settled: false}
    expect(loading.painted).toBe(false)
    for (const part of parts) {
      expect(loading.done([])).toBe(false)
      drawn.add(part)
    }
    expect(loading.painted).toBe(true)
    expect(loading.done([avatar])).toBe(false)
    avatar.settled = true
    avatar.texture = new Texture({
      width: 512,
      height: 256,
    } as unknown as HTMLCanvasElement)
    // It only uploads as the disc draws with it.
    expect(loading.done([avatar])).toBe(false)
    expect(visuals.core.ingredients[0].image.value).toBe(avatar.texture as unknown as Texture)
    expect(loading.done([avatar])).toBe(true)
    // One that failed to decode holds nothing up.
    expect(loading.done([avatar, {settled: true}])).toBe(true)
    loading.dispose()
    expect(watched.size).toBe(0)
    visuals.dispose()
  })
  test('a portal keeps all it shows drawing until that has loaded, only then the first beat falls', () => {
    const fusion = open()
    const {drawn, renderer, watched} = watching()
    const show = new PortalShow(fusion, renderer)
    const visuals = (show as unknown as {visuals: PortalVisuals}).visuals
    const update = (seconds: number) => {
      pass(seconds)
      show.update(fusion.elapsed())
    }
    const parts = [...watched] as Array<Mesh>
    drawn.add(visuals.pigment.mesh)
    for (let frames = 0; frames < 120; frames++) {
      update(1 / 60)
      expect(fusion.begun).toBe(false)
      for (const part of [visuals.inhalation, ...visuals.trails, ...visuals.tails]) {
        expect(part.visible).toBe(true)
      }
    }
    expect(visuals.pigment.visible).toBe(true)
    for (const part of parts) {
      drawn.add(part)
    }
    update(1 / 60)
    expect(fusion.begun).toBe(true)
    expect(watched.size).toBe(0)
    // Loaded, whatever has not come yet hides again.
    expect(visuals.inhalation.visible).toBe(false)
    update(feel.contraction + 0.1)
    expect(fusion.elapsed()).toBeCloseTo(0.1, 1)
    expect(visuals.pigment.visible).toBe(true)
    update(1)
    expect(visuals.pigment.visible).toBe(false)
    fusion.abort()
    show.dispose()
  })
  test('paint whose own pipeline comes late peels off late and still has its time to come over', () => {
    const fusion = open()
    const {drawn, renderer, watched} = watching()
    const show = new PortalShow(fusion, renderer)
    const {visuals} = show as unknown as {visuals: PortalVisuals}
    const update = () => {
      pass(1 / 60)
      show.update(fusion.elapsed())
    }
    for (const part of watched) {
      if (part !== visuals.pigment.mesh) {
        drawn.add(part)
      }
    }
    while (fusion.sinceStrike() < 2) {
      update()
    }
    drawn.add(visuals.pigment.mesh)
    update()
    expect(fusion.begun).toBe(false)
    while (!fusion.begun) {
      update()
    }
    expect(fusion.sinceStrike()).toBeGreaterThan(2 + feel.overture - feel.contraction - 0.05)
    expect(fusion.sinceStrike()).toBeLessThan(2 + feel.overture - feel.contraction + 0.05)
    fusion.abort()
    show.dispose()
  })
})
