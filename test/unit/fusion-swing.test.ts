import type {SatelliteOrbit} from '../../src/lib/gallery/fusion/orbit.ts'
import type {PortalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'

import {afterEach, describe, expect, test} from 'bun:test'

import {Quaternion, Vector3} from 'three/webgpu'

import feel from '../../src/lib/gallery/fusion/feel.ts'
import {introSeconds} from '../../src/lib/gallery/fusion/intro.ts'
import {landingKnock, orbitAngle, orbiting, satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import {overrun} from '../../src/lib/gallery/fusion/swing.ts'
import Tether from '../../src/lib/gallery/fusion/Tether.ts'
import {fusionTiming, fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'

const originalKick = feel.landingKick
const frame: PortalFrame = {
  center: [0, 2, 0],
  floor: 0,
  normal: [0, 0, 1],
  tangent: [1, 0, 0],
  wall: 1.45,
  radius: 0.5,
  orbit: {
    along: 1.35,
    across: 0.8,
    tilt: 0.72,
  },
}
const pose = () => ({
  position: new Vector3,
  quaternion: new Quaternion,
  scale: 1,
})
const body = (index: number): SatelliteOrbit => ({
  index,
  glass: index === 1,
  phase: index * Math.PI - Math.PI / 2 - 0.7,
  start: {
    position: new Vector3(0, 2, -1.45),
    quaternion: new Quaternion,
  },
  scale: 0.6,
  ...index ? {tumble: new Vector3(0, 1, 0)} : {},
})
const work = body(0)
const at = (time: number, timing = fusionTiming, orbit = work, room = frame) => satellitePose(room, timing, orbit, time, undefined, pose()).position
const speed = (time: number) => at(time + 0.0001).distanceTo(at(time - 0.0001)) / 0.0002
afterEach(() => {
  feel.landingKick = originalKick
})
describe('swing', () => {
  test('forced drag leads both ingredients in the direction of travel, growing with speed and shrinking with the free length', () => {
    const tether = new Tether(5.1)
    const center = new Vector3(...frame.center)
    tether.uniforms.to.value.copy(center)
    for (const side of [-1, 1]) {
      const end = new Vector3(side, 2, 0)
      const offset = (rate: number, length = 1) => {
        tether.uniforms.from.value.lerpVectors(center, end, length)
        tether.lead(frame, rate)
        return tether.bow.value.clone()
      }
      expect(offset(0).length()).toBe(0)
      expect(offset(27, 0).length()).toBe(0)
      const fast = offset(26)
      expect(fast.x).toBeCloseTo(0)
      expect(fast.y * side).toBeLessThan(0)
      expect(fast.z * side).toBeGreaterThan(0)
      expect(fast.length()).toBeGreaterThan(0.4)
      expect(offset(13).length()).toBeCloseTo(fast.length() / 2)
      expect(offset(26, 0.25).length()).toBeCloseTo(fast.length() / 4)
    }
    tether.dispose()
  })
  test('the long coast matches release speed, runs through the landing and gives back exactly one extra turn', () => {
    const release = introSeconds(fusionTiming.rhythm.release, fusionTiming)
    expect(speed(release)).toBeGreaterThan(20)
    expect(originalKick).toBe(0.5)
    expect(speed(5.34)).toBeGreaterThan(30)
    feel.landingKick = 0
    expect(speed(5.34)).toBeGreaterThan(20)
    let before = 0
    for (let i = 0; i <= 900; i++) {
      const angle = overrun(release + i / 1000, fusionTiming)
      expect(angle).toBeGreaterThanOrEqual(before - 1e-10)
      expect(angle - before).toBeLessThan(0.028)
      before = angle
    }
    expect(before).toBe(2 * Math.PI)
  })
  test('the kick respects the back wall, floor and ceiling all the way through recovery on a tight rotated orbit', () => {
    const tight: PortalFrame = {
      ...frame,
      center: [4, 1.55, -3],
      ceiling: 3.1,
      normal: [1, 0, 0],
      tangent: [0, 0, -1],
      wall: 0.95,
      orbit: {
        along: 0.85,
        across: 0.43,
        tilt: 0.72,
      },
    }
    for (let angle = 0; angle < 2 * Math.PI; angle += 0.25) {
      const orbit = {
        ...work,
        phase: angle,
      }
      for (let i = 0; i <= 240; i++) {
        const time = fusionTiming.intro + fusionTiming.lull * i / 240
        feel.landingKick = 0
        const plain = at(time, fusionTiming, orbit, tight)
        feel.landingKick = 0.6
        const point = at(time, fusionTiming, orbit, tight)
        expect(point.x).toBeGreaterThan(tight.center[0] - tight.wall + 0.399)
        // Where the game’s own knock already spends the clearance, the kick can’t spend any more.
        expect(point.y).toBeGreaterThan(Math.min(tight.floor + 0.4, plain.y) - 1e-8)
        expect(point.y).toBeLessThan(Math.max(tight.ceiling! - 0.4, plain.y) + 1e-8)
      }
    }
  })
  test('an early failure keeps the ordinary orbit and a later one eases back before the fizzle', () => {
    const timing = fusionTiming
    const {intro, lull} = timing
    const normal = (time: number) => {
      const out = orbiting(frame, work, time, orbitAngle(work.phase, time), 1, pose())
      const knock = landingKnock(time, timing)
      out.position.x *= 1 + knock
      out.position.y += (out.position.y - frame.center[1]) * knock
      return out
    }
    for (const delay of [0.2, 0.5, 0.85, 2]) {
      const outcome = {
        kind: 'failure' as const,
        at: intro + delay,
      }
      const end = Math.min(intro + lull, outcome.at)
      const sample = (time: number) => satellitePose(frame, timing, work, time, outcome, pose())
      if (delay < 0.5) {
        expect(sample(intro - 0.1).position.distanceTo(at(intro - 0.1))).toBeGreaterThan(0.1)
      } else {
        feel.landingKick = 0
        const plain = sample(intro + 0.31)
        feel.landingKick = originalKick
        expect(sample(intro + 0.31).position.distanceTo(plain.position)).toBeGreaterThan(0.1)
        expect(sample(end - 0.0001).position.distanceTo(normal(end - 0.0001).position)).toBeLessThan(1e-6)
      }
      expect(sample(end).position.distanceTo(normal(end).position)).toBeLessThan(1e-8)
    }
  })
  test('a failure that arrives mid-swing slows the current path instead of jumping to the ordinary orbit', () => {
    const {intro, fizzle} = fusionTiming
    const held = {
      ...work,
      home: work.start,
    }
    for (const delay of [0, 0.05, 0.32, 0.7, 1.2]) {
      const failure = {
        kind: 'failure' as const,
        at: intro + delay,
        interruptedSwing: true,
      }
      const sample = (time: number) => satellitePose(frame, fusionTiming, held, time, failure, pose()).position
      expect(sample(failure.at).distanceTo(at(failure.at))).toBeLessThan(1e-8)
      expect(sample(failure.at + 0.0001).distanceTo(at(failure.at))).toBeLessThan(0.005)
      const handoff = failure.at + fizzle * 0.3
      expect(sample(handoff - 0.0001).distanceTo(sample(handoff + 0.0001))).toBeLessThan(0.005)
      expect(sample(failure.at + fizzle).distanceTo(work.start.position)).toBeLessThan(1e-8)
    }
  })
  for (const count of [2, 3, 4]) {
    test(`the kick for ${count} ingredients keeps its incoming tangent, then sheds only the extra radius through the lull`, () => {
      const timing = fusionTimingFor(count)
      const start = introSeconds(timing.rhythm.ignition, timing)
      const release = introSeconds(timing.rhythm.release, timing)
      for (const index of [0, 1]) {
        const orbit = body(index)
        const sample = (after: number) => at(timing.intro + after, timing, orbit)
        const plain = [0, start, release - 0.1, release, timing.intro + timing.lull, timing.minimum]
        const positions = plain.map(time => at(time, timing, orbit))
        feel.landingKick = 0
        expect(plain.map(time => at(time, timing, orbit))).toEqual(positions)
        const origin = sample(0)
        const incoming = sample(-0.0001).sub(sample(-0.0002)).normalize()
        const baseline = Array.from({length: Math.ceil(timing.lull * 1000) + 1}, (_, i) => sample(i / 1000))
        feel.landingKick = originalKick
        expect(sample(0)).toEqual(origin)
        for (const time of [0.002, 0.01, 0.02]) {
          const travel = sample(time).sub(origin)
          expect(travel.length()).toBeGreaterThan(baseline[Math.round(time * 1000)].distanceTo(origin))
          expect(travel.normalize().dot(incoming)).toBeGreaterThan(0.9999)
        }
        const center = new Vector3(...frame.center)
        const deviations = baseline.map((point, i) => {
          const kicked = sample(i / 1000)
          if (i >= 280) {
            // Same angular path even across the end of Overrun, not another lap or a lingering phase offset.
            expect(kicked.clone().sub(center).normalize().dot(point.clone().sub(center).normalize())).toBeCloseTo(1, 10)
          }
          return point.distanceTo(kicked)
        })
        expect(Math.max(...deviations)).toBeGreaterThan(0.32)
        expect(Math.max(...deviations)).toBeLessThan(0.65)
        expect(deviations[280]).toBeGreaterThan(0.35)
        expect(deviations[500]).toBeGreaterThan(0.25)
        expect(deviations[Math.round(timing.lull * 500)]).toBeCloseTo(0.27, 2)
        expect(deviations[1000]).toBeGreaterThan(0.05)
        expect(deviations.at(-1)).toBe(0)
        expect(deviations.at(-2)!).toBeLessThan(1e-6)
        for (let i = 281; i < deviations.length; i++) {
          const step = deviations[i - 1] - deviations[i]
          expect(step).toBeGreaterThanOrEqual(0)
          expect(step).toBeLessThan(0.002)
        }
      }
    })
  }
})
