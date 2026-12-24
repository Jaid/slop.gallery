import type {SatelliteOrbit, SatellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import type {PortalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import type {Path} from '../../src/lib/gallery/fusion/SnappedTether.ts'

import {describe, expect, test} from 'bun:test'

import {Box3, Quaternion, Sphere, Vector3} from 'three/webgpu'

import {portraitFrame} from '../../src/frames/index.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import {portraitGripVolume} from '../../src/lib/gallery/fusion/grip.ts'
import {introTether} from '../../src/lib/gallery/fusion/intro.ts'
import LimpRope from '../../src/lib/gallery/fusion/LimpRope.ts'
import {satellitePhase, satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import {comesApart, dissolved, halfGlow, suckedIn, tailGlow} from '../../src/lib/gallery/fusion/snap.ts'
import SnappedTether, {nodes} from '../../src/lib/gallery/fusion/SnappedTether.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'

const frame: PortalFrame = {
  center: [4, 1.8, 1.45],
  ceiling: 4,
  floor: 0,
  normal: [0, 0, 1],
  orbit: {
    along: 1.35,
    across: 0.8,
    tilt: 0.72,
  },
  radius: 0.5,
  tangent: [1, 0, 0],
  wall: 1.45,
}
const linger = feel.tailLinger
const {intro} = fusionTiming
const body = (index: number): SatelliteOrbit => ({
  glass: index === 1,
  index,
  phase: satellitePhase(index),
  scale: index ? 1 : 0.6,
  start: {
    position: new Vector3(4, 1.8, 0),
    quaternion: new Quaternion,
  },
  ...index ? {tumble: new Vector3(0, 1, 0)} : {},
})
const volumes = [portraitGripVolume(0.9, 0.7, portraitFrame('classic')), {
  box: new Box3(new Vector3(-0.14, -0.14, -0.14), new Vector3(0.14, 0.14, 0.14)),
  sphere: new Sphere(new Vector3, 0.14),
}]
const snap = (index: number, path?: Path) => {
  const orbit = body(index)
  return new SnappedTether(frame, fusionTiming, {
    orbit,
    volume: volumes[index],
  }, path ?? ((elapsed, out) => satellitePose(frame, fusionTiming, orbit, elapsed, undefined, out)), linger)
}
const point = (tether: SnappedTether, node: number, age: number) => tether.at(node, age, new Vector3)
const lengthAt = (tether: SnappedTether, age: number) => Array.from({length: nodes - 1}, (_, i) => point(tether, i, age).distanceTo(point(tether, i + 1, age))).reduce((sum, piece) => sum + piece, 0)
describe('limp rope', () => {
  test('hangs straight down once it has calmed, as long as ever, and never stretches while it is torn along', () => {
    const count = 12
    const piece = 0.06
    const rope = new LimpRope(count, {
      ceiling: Infinity,
      floor: -Infinity,
      wall: [0, 0, 1, 1e3],
    })
    for (let i = 0; i < count; i++) {
      rope.points[i * 3] = i * piece
    }
    const step = 1 / 720
    const longest = () => Math.max(...Array.from({length: count - 1}, (_, i) => Math.hypot(...[0, 1, 2].map(axis => rope.points[(i + 1) * 3 + axis] - rope.points[i * 3 + axis]))))
    for (let i = 0; i < 720; i++) {
      // Whirled at 40 m/s.
      const angle = i * step * 25
      const at = [Math.cos(angle) * 1.6 - 1.6, 0, Math.sin(angle) * 1.6]
      for (const axis of [0, 1, 2]) {
        rope.speeds[axis] = (at[axis] - rope.points[axis]) / step
        rope.points[axis] = at[axis]
      }
      rope.step(step, piece, 1, 0, 0)
      expect(longest()).toBeLessThan(piece * 1.08)
    }
    rope.speeds.fill(0)
    for (let i = 0; i < 720 * 12; i++) {
      rope.speeds.fill(0, 0, 3)
      rope.step(step, piece, 1, 0, 0)
    }
    expect(rope.points[1] - rope.points[count * 3 - 2]).toBeCloseTo((count - 1) * piece, 3)
  })
})
describe('snapped tether', () => {
  for (const index of [0, 1]) {
    const name = index ? 'orb' : 'work'
    test(`starts out as the ${name}’s whole tether was and tears it where both halves meet`, () => {
      const tether = snap(index)
      const [from, bow] = [new Vector3, new Vector3]
      expect(tether.portalHalf(0, from, bow)).toBeCloseTo(tether.torn, 9)
      expect(point(tether, nodes - 1, 0).distanceTo(from)).toBeLessThan(0.002)
      expect(tether.torn).toBeGreaterThan(0.25)
      expect(tether.torn).toBeLessThan(0.6)
      expect(tether.flow).toBeCloseTo(introTether(index, intro - 1e-5, fusionTiming)!.flow, 6)
      expect(lengthAt(tether, 0)).toBeCloseTo(tether.length, 2)
    })
    test(`the ${name} drags its half along, which neither stretches nor leaves the room and ends up hanging off it`, () => {
      const tether = snap(index)
      const pose: SatellitePose = {
        position: new Vector3,
        quaternion: new Quaternion,
        scale: 1,
      }
      for (let age = 0; age < linger; age += 0.01) {
        satellitePose(frame, fusionTiming, body(index), intro + age, undefined, pose)
        expect(point(tether, 0, age).distanceTo(pose.position)).toBeLessThan(0.06)
        const length = lengthAt(tether, age)
        // It only gets longer by the twist running out of its threads.
        expect(length / tether.lengthAt(age)).toBeCloseTo(1, 1)
        for (let node = 0; node < nodes; node++) {
          const {x, y, z} = point(tether, node, age)
          expect(Number.isFinite(x + y + z)).toBe(true)
          expect(y).toBeGreaterThan(-0.05)
          expect(z).toBeGreaterThan(-0.05)
        }
      }
      // Limp, its loose end hangs well below where it comes out of what it holds, trailing a little.
      for (let age = 2; age < linger; age += 0.1) {
        const [out, loose] = [point(tether, tether.buried(age) * (nodes - 1), age), point(tether, nodes - 1, age)]
        expect(out.y - loose.y).toBeGreaterThan(tether.lengthAt(age) * (1 - tether.buried(age)) * 0.6)
      }
    })
  }
  test('looks the same at a moment however the playhead got there', () => {
    const [played, jumped] = [snap(1), snap(1)]
    for (let age = 0; age < 1.5; age += 1 / 60) {
      point(played, 5, age)
    }
    for (const age of [1.234, 0.2, 0.9]) {
      expect(point(jumped, 12.4, age)).toEqual(point(played, 12.4, age))
    }
  })
  test('falls on by itself once the portal has handed the satellite back', () => {
    const orbit = body(1)
    const handedBack = 0.9
    const tether = snap(1, (elapsed, out) => (elapsed < intro + handedBack ? satellitePose(frame, fusionTiming, orbit, elapsed, undefined, out) : undefined))
    const before = point(tether, 0, handedBack)
    const after = point(tether, 0, handedBack + 0.4)
    expect(after.y).toBeLessThan(before.y - 0.2)
    expect(lengthAt(tether, handedBack + 0.4)).toBeLessThan(tether.lengthAt(1.3) * 1.02)
  })
  test('the portal sucks its half in, still turning, and the other one dissolves from its loose end up', () => {
    const tether = snap(0)
    const portal = new Vector3(...frame.center)
    const [from, bow] = [new Vector3, new Vector3]
    let left = Infinity
    for (let age = 0; age < suckedIn; age += 0.01) {
      const gone = tether.portalHalf(age, from, bow)!
      expect(1 - gone).toBeLessThan(left)
      left = 1 - gone
      expect(halfGlow(age)).toBeGreaterThan(1)
    }
    expect(from.distanceTo(portal)).toBeLessThan(0.12)
    expect(tether.portalHalf(suckedIn, from, bow)).toBeUndefined()
    expect(halfGlow(suckedIn)).toBe(0)
    expect(dissolved(0.1, linger)).toBe(0)
    expect(dissolved(linger * 0.76, linger)).toBeCloseTo(1, 9)
    expect(comesApart(1, 0, linger)).toBeLessThan(comesApart(0.5, 0, linger))
    expect(comesApart(0.5, 0, linger)).toBeLessThan(comesApart(0, 1, linger))
    expect(comesApart(0, 1, linger)).toBeLessThan(linger)
    expect(tailGlow(linger, linger)).toBe(0)
    expect(tailGlow(0, linger)).toBeGreaterThan(tailGlow(1, linger))
  })
})
