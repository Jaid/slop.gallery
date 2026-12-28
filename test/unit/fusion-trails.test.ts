import type {FusionOutcome} from '../../src/lib/gallery/fusion/Fusion.ts'
import type {PortalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import type RealityWarp from '../../src/lib/gallery/fusion/RealityWarp.ts'
import type {FusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import type {Writer} from '../../src/lib/gallery/fusion/trails/Trace.ts'

import {describe, expect, test} from 'bun:test'

import {lerp} from 'math'
import {Box3, Mesh, PerspectiveCamera, Quaternion, Vector3} from 'three/webgpu'

import {inhalationIds, rolledInhalation} from '../../src/inhalations/choice.ts'
import {covers, drawOrder} from '../../src/lib/gallery/fusion/drawOrder.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import {introSeconds, warpIntro} from '../../src/lib/gallery/fusion/intro.ts'
import {backInOrbit, satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'
import {rolledTrail, trailIds} from '../../src/lib/gallery/fusion/trails/choice.ts'
import {designs} from '../../src/lib/gallery/fusion/trails/designs.ts'
import Ink from '../../src/lib/gallery/fusion/trails/Ink.ts'
import Trace, {impression, penDown, penUp} from '../../src/lib/gallery/fusion/trails/Trace.ts'
import {spookOrb} from '../../src/orbs/index.ts'

const frame: PortalFrame = {
  center: [4, 2, 1.565],
  normal: [0, 0, 1],
  tangent: [1, 0, 0],
  orbit: {
    along: 1.35,
    across: 0.8,
    tilt: 0.72,
  },
  floor: 0,
  wall: 1.565,
  radius: 0.5,
}
const writer = (index: number): Writer => ({
  orbit: {
    index,
    glass: index === 1,
    phase: index * Math.PI - Math.PI / 2 - 0.7,
    scale: 0.49,
    start: {
      position: new Vector3(4, 2, 0.1),
      quaternion: new Quaternion,
    },
    ...index ? {tumble: new Vector3(1, 0, 0)} : {},
  },
  volume: {box: new Box3(new Vector3(-1, -0.5, -0.095), new Vector3(1, 0.5, -0.04))},
})
/** the middle of what the writer holds, as the fusion really moves it */
const middleAt = ({orbit, volume}: Writer, timing: FusionTiming, time: number, outcome?: FusionOutcome) => {
  const {position, quaternion, scale} = satellitePose(frame, timing, orbit, time, outcome, {
    position: new Vector3,
    quaternion: new Quaternion,
    scale: 1,
  })
  return volume.box.getCenter(new Vector3).multiplyScalar(scale).applyQuaternion(quaternion).add(position)
}
const failure = (at: number, interruptedSwing = false) => ({
  outcome: {
    kind: 'failure' as const,
    at,
    ...interruptedSwing ? {interruptedSwing} : {},
  },
})
describe('trails', () => {
  test('one stable trail per environment, with every roll possible for each inhalation', () => {
    expect(Object.keys(designs)).toEqual([...trailIds])
    expect(rolledTrail(0)).toBe('organza')
    const pairs = new Set<string>
    for (let seed = 0; seed < 1536; seed++) {
      const trail = rolledTrail(seed)
      pairs.add(`${rolledInhalation(seed)}:${trail}`)
      expect(rolledTrail(seed)).toBe(trail)
    }
    expect(pairs.size).toBe(inhalationIds.length * trailIds.length)
  })
  test('the actual glass decides which marks follow the room', () => {
    const glass = writer(1)
    const solid = writer(1)
    solid.orbit.glass = false
    const timing = fusionTimingFor(2)
    const release = introSeconds(timing.rhythm.release, timing)
    const twist = (held: Writer) => {
      const trace = new Trace(frame, timing, held)
      return trace.at(trace.written(release)).warp.x
    }
    expect(twist(glass)).toBe(0)
    expect(twist(solid)).toBeCloseTo(1.5)
  })
  test('the marks, the tethers and a glass orb draw after the portal’s lens has bent the view and before its glow, with and without an orb’s contents', () => {
    for (const contents of [undefined, spookOrb.contents]) {
      const portal = new PortalVisuals(contents)
      const order = (part: string) => portal.core.getObjectByName(`fusion-portal-${part}`)?.renderOrder ?? 0
      const lens = Math.max(order('disc'), order('filling'))
      const held = [...portal.tethers, ...portal.trails.flatMap(ink => ink.children)].map(({renderOrder}) => renderOrder)
      expect(Math.min(...held)).toBeGreaterThan(lens)
      // The orb hides the end of the tether inside it.
      expect(Math.max(...held)).toBeLessThan(drawOrder.glass)
      expect(drawOrder.glass).toBeLessThan(order('glow'))
      portal.dispose()
    }
  })
  test('the disc covers a glass orb only while that passes behind it', () => {
    const camera = new PerspectiveCamera(50)
    camera.position.set(0, 2, 5)
    camera.lookAt(0, 2, 0)
    camera.updateMatrixWorld()
    const center = new Vector3(0, 2, 0)
    const covered = (x: number, z: number) => covers(camera, center, 0.5, new Vector3(x, 2, z))
    expect(covered(0, -0.5)).toBe(true)
    expect(covered(0, 0.5)).toBe(false)
    // Farther away, it looks closer to the middle.
    expect(covered(0.54, -0.5)).toBe(true)
    expect(covered(0.56, -0.5)).toBe(false)
  })
  for (const id of trailIds) {
    test(`${id} warms only the chosen materials, keeps its geometry through the landing and disposes every layer`, () => {
      const ink = new Ink(id, 0)
      designs[id](ink)
      const meshes = ink.children.filter((child): child is Mesh => child instanceof Mesh)
      expect(meshes.length).toBe(['aurora', 'gossamer', 'hyperloop', 'ikat'].includes(id) ? 1 : 2)
      const materials = meshes.map(mesh => mesh.material)
      const timing = fusionTimingFor(2)
      const held = writer(0)
      const draw = (time: number) => ink.update(held, frame, timing, time)
      expect(ink.energy.value).toBe(0)
      draw(4.79)
      expect(ink.energy.value).toBeCloseTo(0.8, 2)
      const geometry = meshes.map(mesh => mesh.geometry)
      const stamp = geometry.map(g => Bun.hash(g.getAttribute('position').array.buffer))
      let freed = 0
      for (const mesh of meshes) {
        mesh.geometry.addEventListener('dispose', () => {
          freed++
        })
        if (!Array.isArray(mesh.material)) {
          mesh.material.addEventListener('dispose', () => {
            freed++
          })
        }
      }
      const gone = penUp(timing) + feel.trailDrying
      for (const time of [5.1, 5.55, 4.79, 5.95, gone - 0.1, gone + 0.1]) {
        draw(time)
        expect(ink.visible).toBe(time < gone)
        if (ink.visible) {
          // on the playhead, backward too, for marks that move by themselves
          expect(ink.clock.value).toBe(time)
        }
        for (const [i, mesh] of meshes.entries()) {
          expect(mesh.material).toBe(materials[i])
          expect(mesh.geometry).toBe(geometry[i])
          expect(Bun.hash(mesh.geometry.getAttribute('position').array.buffer)).toBe(stamp[i])
        }
      }
      ink.dispose()
      expect(freed).toBe(meshes.length * 2)
    })
  }
  for (const count of [2, 3, 4]) {
    const timing = fusionTimingFor(count)
    const lifted = penUp(timing)
    const back = backInOrbit(timing)
    const release = introSeconds(timing.rhythm.release, timing)
    test(`follows the centers of the held volumes from the whirl through the kick back into their orbit for ${count} ingredients`, () => {
      // The pens lift on the way there, but the feel can have them follow it to the end.
      expect(lifted).toBeCloseTo(timing.intro + feel.trailUntil, 9)
      expect(lifted).toBeLessThan(back)
      for (let index = 0; index < count; index++) {
        const held = writer(index)
        const first = penDown(timing)
        const trace = new Trace(frame, timing, held)
        expect(trace.length).toBeGreaterThan(25)
        let error = 0
        for (let i = 0; i <= 1231; i++) {
          const time = lerp(back, first, i / 1231)
          const actual = trace.at(trace.written(time))
          error = Math.max(error, actual.point.distanceTo(middleAt(held, timing, time)))
          expect(actual.at).toBeCloseTo(time, 7)
        }
        expect(error).toBeLessThan(0.002)
      }
    })
    test(`at ${count} ingredients, lifting the pens freezes the entire trace and starts the dissolve`, () => {
      const trace = new Trace(frame, timing, writer(0))
      const snapshot = trace.marks.map(mark => mark.point.toArray())
      const at = (time: number) => impression(time, timing)
      expect(at(introSeconds(timing.rhythm.ignition, timing))).toBeUndefined()
      for (const time of [release, timing.intro, timing.intro + 0.4, lifted - 0.01]) {
        const {dry, writing, energy} = at(time)!
        expect(writing).toBe(time)
        expect(dry).toBe(0)
        expect(energy).toBeCloseTo(1, 6)
      }
      for (const time of [lifted, lifted + 0.47, lifted + 0.2]) {
        const {dry, writing, energy} = at(time)!
        expect(writing).toBe(lifted)
        expect(dry).toBeCloseTo((time - lifted) / feel.trailDrying)
        expect(energy).toBeGreaterThan(0)
      }
      expect(trace.marks.map(mark => mark.point.toArray())).toEqual(snapshot)
      expect(at(lifted + feel.trailDrying + 1e-6)).toBeUndefined()
      expect(at(timing.minimum)).toBeUndefined()
      expect(impression(release, timing, {canceledAt: timing.intro - 2})).toBeUndefined()
      expect(impression(release, timing, {canceledAt: release - 0.1})!.writing).toBe(release - 0.1)
    })
  }
  test('the marks of the whirl keep how the room was bent as each was laid', () => {
    const timing = fusionTimingFor(2)
    const [work, orb] = [0, 1].map(index => new Trace(frame, timing, writer(index)))
    const warp = {uniforms: Object.fromEntries(['chroma', 'darkness', 'front', 'pull', 'reach', 'ripple', 'twist'].map(name => [name, {value: 0}]))} as unknown as RealityWarp
    for (let time = penDown(timing) + 0.01; time < timing.intro; time += 1 / 90) {
      warpIntro(warp, time, timing)
      const {twist, pull, reach} = warp.uniforms
      const laid = work.at(work.written(time)).warp.toArray()
      for (const [index, {value}] of [twist, pull, reach].entries()) {
        expect(laid[index]).toBeCloseTo(value, 2)
      }
      expect(orb.at(orb.written(time)).warp.toArray()).toEqual([0, 0, 0])
    }
  })
  test('the pens lift before a fusion that breaks off sends the satellites another way than the one traced', () => {
    const timing = fusionTimingFor(2)
    const {intro, lull} = timing
    const release = introSeconds(timing.rhythm.release, timing)
    for (const [course, lifts] of [
      [failure(intro), release],
      [failure(intro + 0.6), release],
      [failure(intro, true), intro],
      [failure(intro + 0.6, true), intro + 0.6],
      [failure(intro + lull + 0.4), penUp(timing)],
      [{
        canceledAt: intro + 0.2,
        ...failure(intro + 0.2, true),
      }, intro + 0.2],
      [{
        canceledAt: release - 0.3,
        ...failure(intro),
      }, release - 0.3],
    ] as const) {
      expect(penUp(timing, course)).toBeCloseTo(lifts, 10)
      for (const index of [0, 1]) {
        const held = writer(index)
        const trace = new Trace(frame, timing, held)
        let error = 0
        for (let time = penDown(timing); time <= lifts; time += 0.0031) {
          error = Math.max(error, trace.at(trace.written(time)).point.distanceTo(middleAt(held, timing, time, course.outcome)))
        }
        expect(error).toBeLessThan(0.002)
      }
    }
  })
  test('a ribbon narrows and widens gradually along the flight, even where that turns tighter or straighter at once', () => {
    const timing = fusionTimingFor(2)
    for (const index of [0, 1]) {
      const ink = new Ink('gossamer', index)
      designs.gossamer(ink)
      ink.update(writer(index), frame, timing, timing.intro)
      const {geometry} = ink.children[0] as Mesh
      const [bend, heading, stroke] = ['bend', 'heading', 'stroke'].map(name => geometry.getAttribute(name))
      const [here, before, along] = [new Vector3, new Vector3, new Vector3]
      /** what turns the stroke off its heading at a mark, which alone narrows the ribbon */
      const turning = (vertex: number, out: Vector3) => out.fromBufferAttribute(bend, vertex).cross(along.fromBufferAttribute(heading, vertex))
      let steepest = 0
      let tightest = 0
      // two vertices to a mark, one on either side
      for (let vertex = 2; vertex < bend.count; vertex += 2) {
        if (stroke.getY(vertex) < timing.intro) {
          continue
        }
        turning(vertex, here)
        turning(vertex - 2, before)
        tightest = Math.max(tightest, here.length())
        steepest = Math.max(steepest, here.distanceTo(before) / (stroke.getX(vertex) - stroke.getX(vertex - 2)))
      }
      // still told of the bends it has to narrow in
      expect(tightest).toBeGreaterThan(1)
      expect(steepest).toBeLessThan(20)
      ink.dispose()
    }
  })
  test('the pens ease off toward the planned lift, and the soft end moves in without a jump as a fusion breaks off sooner', () => {
    const timing = fusionTimingFor(2)
    const planned = penUp(timing)
    const from = penDown(timing) + 0.01
    for (let time = from; time < planned + feel.trailDrying; time += 0.01) {
      expect(impression(time, timing)!.lift).toBe(planned)
    }
    // The last breaks off while the pens already ease off.
    for (const at of [timing.intro - 0.2, timing.intro + 0.3, planned - 0.05]) {
      const course = {canceledAt: at}
      const liftAt = (time: number) => impression(time, timing, course)!.lift
      expect(liftAt(from)).toBe(planned)
      expect(liftAt(at)).toBe(planned)
      let before = planned
      for (let time = at; time < at + 0.2; time += 0.001) {
        const lift = liftAt(time)
        expect(lift).toBeLessThanOrEqual(before)
        expect(before - lift).toBeLessThan((planned - at) * 0.02)
        before = lift
      }
      expect(before).toBeCloseTo(at, 9)
      // on the playhead, backward too
      expect(liftAt(at)).toBe(planned)
    }
  })
  test('the marks are laid down ahead, one trail at a time, well before the whirl sets off', () => {
    for (const count of [2, 3, 4]) {
      const timing = fusionTimingFor(count)
      const inks = Array.from({length: count}, (_, index) => {
        const ink = new Ink('solstice', index)
        designs.solstice(ink)
        return ink
      })
      const meshes = inks.map(ink => ink.children[0] as Mesh)
      const blank = meshes.map(mesh => mesh.geometry)
      const laid: Array<number> = []
      for (let time = 0; time < penDown(timing); time += 1 / 60) {
        const before = meshes.filter((mesh, index) => mesh.geometry !== blank[index]).length
        for (const [index, ink] of inks.entries()) {
          ink.update(writer(index), frame, timing, time)
          expect(ink.visible).toBe(false)
        }
        const after = meshes.filter((mesh, index) => mesh.geometry !== blank[index]).length
        expect(after - before).toBeLessThan(2)
        if (after > before) {
          laid.push(time)
        }
      }
      expect(laid).toHaveLength(count)
      expect(penDown(timing) - laid.at(-1)!).toBeGreaterThan(0.3)
      for (const ink of inks) {
        ink.dispose()
      }
    }
  })
  test('the feel can lift the pens anywhere from full speed on, without laying the marks anew', () => {
    const timing = fusionTimingFor(2)
    const release = introSeconds(timing.rhythm.release, timing)
    const {trailUntil} = feel
    const ink = new Ink('solstice', 0)
    designs.solstice(ink)
    try {
      const geometries = new Set
      for (const [until, lifts] of [[release - timing.intro, release], [0, timing.intro], [1, timing.intro + 1], [9, backInOrbit(timing)]] as const) {
        feel.trailUntil = until
        expect(penUp(timing)).toBeCloseTo(lifts, 9)
        ink.update(writer(0), frame, timing, lifts + feel.trailDrying / 2)
        expect(ink.visible).toBe(true)
        expect(ink.dry.value).toBeCloseTo(0.5, 9)
        geometries.add((ink.children[0] as Mesh).geometry)
        ink.update(writer(0), frame, timing, lifts + feel.trailDrying + 0.001)
        expect(ink.visible).toBe(false)
      }
      expect(geometries.size).toBe(1)
    } finally {
      feel.trailUntil = trailUntil
      ink.dispose()
    }
  })
})
