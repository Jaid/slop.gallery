import type {PortalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import type {Writer} from '../../src/lib/gallery/fusion/trails/Trace.ts'

import {describe, expect, test} from 'bun:test'

import {Box3, Mesh, Quaternion, Vector3} from 'three/webgpu'

import {inhalationIds, rolledInhalation} from '../../src/inhalations/choice.ts'
import {grab, introSeconds} from '../../src/lib/gallery/fusion/intro.ts'
import {satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionPulse, fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'
import {rolledTrail, trailIds} from '../../src/lib/gallery/fusion/trails/choice.ts'
import {designs} from '../../src/lib/gallery/fusion/trails/designs.ts'
import Ink from '../../src/lib/gallery/fusion/trails/Ink.ts'
import Trace, {impression, penUp} from '../../src/lib/gallery/fusion/trails/Trace.ts'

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
describe('trails', () => {
  test('one stable trail per environment, with all five rolls possible for each inhalation', () => {
    expect(trailIds).toEqual(['gossamer', 'cinders', 'aurora', 'milky-way', 'daybreak'])
    expect(Object.keys(designs)).toEqual([...trailIds])
    expect([0, 17, 3, 1, 13, 6, 18, 5, 2, 23].map(rolledTrail)).toEqual(['gossamer', 'cinders', 'aurora', 'milky-way', 'daybreak', 'gossamer', 'cinders', 'aurora', 'milky-way', 'daybreak'])
    const pairs = new Set<string>
    for (let seed = 0; seed < 512; seed++) {
      const trail = rolledTrail(seed)
      pairs.add(`${rolledInhalation(seed)}:${trail}`)
      expect(rolledTrail(seed)).toBe(trail)
    }
    expect(pairs.size).toBe(inhalationIds.length * trailIds.length)
  })
  test('the actual glass decides which marks and knots follow the room, even without orb contents', () => {
    const glass = writer(1)
    const solid = writer(1)
    solid.orbit.glass = false
    const timing = fusionTimingFor(2)
    const clear = new Trace(frame, timing, glass)
    const opaque = new Trace(frame, timing, solid)
    expect(clear.marks.at(-1)!.warp.x).toBe(0)
    expect(opaque.marks.at(-1)!.warp.x).toBeCloseTo(1.5)
    const spare = PortalVisuals.prepare()
    const portal = PortalVisuals.take(undefined, true)
    expect(spare).toBe(portal)
    expect(portal.tethers.map(t => [t.renderOrder, t.material.depthTest])).toEqual([[-2, true], [-0.5, false]])
    portal.dispose()
  })
  for (const id of trailIds) {
    test(`${id} warms only the chosen materials, keeps its geometry through release and disposes every layer`, () => {
      const ink = new Ink(id, 0)
      designs[id](ink)
      const meshes = ink.children.filter((child): child is Mesh => child instanceof Mesh)
      expect(meshes.length).toBe(id === 'cinders' || id === 'daybreak' ? 2 : 1)
      const materials = meshes.map(mesh => mesh.material)
      const timing = fusionTimingFor(2)
      const held = writer(0)
      const draw = (time: number) => ink.update(held, frame, timing, time)
      expect(ink.energy.value).toBe(0)
      draw(4.79)
      expect(ink.energy.value).toBeCloseTo(0.85, 2)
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
      for (const time of [5.1, 5.55, 4.79, 6]) {
        draw(time)
        expect(ink.visible).toBe(time < 6)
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
    const release = penUp(timing)
    test(`reconstructs the centers of the held volumes all the way through the whirl for ${count} ingredients`, () => {
      for (let index = 0; index < count; index++) {
        const held = writer(index)
        const first = introSeconds(grab(index, timing.rhythm), timing)
        const trace = new Trace(frame, timing, held)
        expect(trace.length).toBeGreaterThan(8)
        // The work is part of the room’s warp. The glass ball is drawn over it.
        expect(trace.marks.at(-1)!.warp.x).toBeCloseTo(held.orbit.glass ? 0 : 1.5)
        const pose = {
          position: new Vector3,
          quaternion: new Quaternion,
          scale: 1,
        }
        let error = 0
        for (let i = 0; i <= 431; i++) {
          const time = release - (release - first) * i / 431
          const actual = trace.at(trace.written(time))
          satellitePose(frame, timing, held.orbit, time, undefined, pose)
          const middle = held.volume.box.getCenter(new Vector3).multiplyScalar(pose.scale).applyQuaternion(pose.quaternion).add(pose.position)
          error = Math.max(error, actual.point.distanceTo(middle))
          expect(actual.at).toBeCloseTo(time, 7)
        }
        expect(error).toBeLessThan(0.001)
      }
    })
    test(`at ${count} ingredients, release freezes the entire trace and starts the dissolve, which ends before brewing`, () => {
      const trace = new Trace(frame, timing, writer(0))
      const snapshot = trace.marks.map(mark => mark.point.toArray())
      const at = (time: number) => impression(0, time, timing)
      expect(at(introSeconds(timing.rhythm.ignition, timing))).toBeUndefined()
      expect(at(release)!.dry).toBe(0)
      for (const time of [release, timing.intro + 0.27, release + 0.08, timing.intro, release + 0.63]) {
        const {dry, writing, energy} = at(time)!
        expect(writing).toBe(release)
        expect(trace.written(writing)).toBeCloseTo(trace.length, 7)
        expect(dry).toBeCloseTo((time - release) / (fusionPulse / 2))
        expect(energy).toBeGreaterThan(0)
      }
      expect(trace.marks.map(mark => mark.point.toArray())).toEqual(snapshot)
      expect(at(release + fusionPulse / 2 + 1e-6)).toBeUndefined()
      expect(at(timing.intro + timing.lull)).toBeUndefined()
      expect(at(timing.minimum)).toBeUndefined()
      expect(impression(0, release, timing, timing.intro - 2)).toBeUndefined()
      expect(impression(0, release, timing, release - 0.1)!.writing).toBe(release - 0.1)
    })
  }
})
