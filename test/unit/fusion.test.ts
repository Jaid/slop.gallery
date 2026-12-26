import type {FusionOutcome} from '../../src/lib/gallery/fusion/Fusion.ts'
import type {SatelliteOrbit, SatellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import type {MomentRings} from '../../src/lib/gallery/fusion/portalRings.ts'

import {describe, expect, spyOn, test} from 'bun:test'

import {lerp} from 'math'
import {BufferGeometry, Quaternion, Vector3} from 'three/webgpu'

import {beatReach, turnWarp, twistAt, whippedAt} from '../../src/lib/gallery/fusion/beat.ts'
import {brewing, handedOver, portalEnvelope, ringLasting, vanishRingOver} from '../../src/lib/gallery/fusion/envelope.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import Fusion, {resultPatience} from '../../src/lib/gallery/fusion/Fusion.ts'
import {emergence, grab, implosion, introSeconds, introTether, laps, pulse, setsOff, tornOpen, whirled, whirling} from '../../src/lib/gallery/fusion/intro.ts'
import {introOrbitRate, orbitAngle, orbitPoint, satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import {portalFrame, portalRadius, portalRebound, satelliteSize, touchesPortal} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {momentRings} from '../../src/lib/gallery/fusion/portalRings.ts'
import {bowAt, gathering, speedAt, turnedAt, turnedInAll} from '../../src/lib/gallery/fusion/pull.ts'
import {firstTurn, fusionPulse, fusionTiming, fusionTimingFor, imageAt, introTurns, minimumTurns, nextTurn, surfacingShare, turnAt, turnFrom, turnStart, vanished} from '../../src/lib/gallery/fusion/timing.ts'
import {tweenCurves} from '../../src/lib/tweens.ts'
import worldClock from '../../src/lib/worldClock.ts'
import PartyEffect from '../../src/party_effects/base/PartyEffect.ts'
import {noneRing, portalRings} from '../../src/portal_rings/index.ts'
import {handover} from '../../src/portal_rings/lib/ringNodes.ts'
import {ringMoments} from '../../src/portal_rings/moments.ts'

const work = {
  id: 'work',
  position: [2, 2.4, -5] as [number, number, number],
  rotation: Math.PI / 2,
  width: 1.2,
  height: 1.6,
}
const surroundings = {
  floor: 0,
  room: 8,
  sides: [6, 6] as const,
}
const frame = portalFrame(work, surroundings)
/** a fusion of the hung portrait and one more ingredient, both with an image */
const pair = 2
const {rhythm} = fusionTiming
const {ignition, release} = rhythm
const shockwave = portalRings.find(ring => ring.id === 'shockwave')!
/** the plain shockwave at every moment, for checks of how each moment sends out its own, whichever ring the game has it draw, none included */
const everyMoment: Partial<MomentRings> = Object.fromEntries(ringMoments.map(moment => [moment, shockwave]))
/** Runs `check` with every portal drawing `rings` at their moments, as the fusion editor has them draw others, and the game’s own again after. */
const drawing = (rings: Partial<MomentRings>, check: () => void) => {
  const drawn = momentRings as MomentRings
  const own = {...drawn}
  Object.assign(drawn, rings)
  try {
    check()
  } finally {
    Object.assign(drawn, own)
  }
}
const pose = (): SatellitePose => ({
  position: new Vector3,
  quaternion: new Quaternion,
  scale: 1,
})
const wallSide = (point: Vector3) => (point.x - work.position[0]) * frame.normal[0] + (point.z - work.position[2]) * frame.normal[2]
describe('portal frame', () => {
  test('the portal floats in front of its work at about eye height, facing out of the wall', () => {
    expect(frame.normal[0]).toBeCloseTo(1)
    expect(frame.normal[2]).toBeCloseTo(0)
    expect(frame.center[0] - work.position[0]).toBeGreaterThan(0.9)
    expect(frame.center[1]).toBeGreaterThanOrEqual(1.55)
    expect(frame.center[1]).toBeLessThanOrEqual(2.05)
    const dot = frame.normal[0] * frame.tangent[0] + frame.normal[2] * frame.tangent[2]
    expect(dot).toBeCloseTo(0)
  })
  test('the orbit narrows beside a corner and stays clear of the wall behind the work', () => {
    const cornered = portalFrame(work, {
      ...surroundings,
      sides: [1.6, 6],
    })
    expect(cornered.orbit.along).toBeLessThan(frame.orbit.along)
    expect(cornered.orbit.along + satelliteSize / 2).toBeLessThan(1.6)
    const cramped = portalFrame(work, {
      ...surroundings,
      room: 2.2,
    })
    for (const each of [frame, cramped]) {
      const point = orbitPoint(each, -Math.PI / 2, 1, new Vector3)
      expect(wallSide(point)).toBeGreaterThan(satelliteSize / 2)
    }
  })
  test('the portal floats as far out as the feel has it where the room leaves space, and nearer where the room doesn’t', () => {
    const own = feel.portalDistance
    const out = (distance: number, room = surroundings.room) => {
      feel.portalDistance = distance
      try {
        return portalFrame(work, {
          ...surroundings,
          room,
        }).wall
      } finally {
        feel.portalDistance = own
      }
    }
    expect(frame.wall).toBe(feel.portalDistance)
    expect(out(2.4)).toBe(2.4)
    expect(out(0.6)).toBe(0.6)
    // 45% of the way across a room 4 m deep
    expect(out(2.4, 4)).toBeCloseTo(1.8, 12)
    // never nearer than 95 cm, but for a nearer distance of its own
    expect(out(1.45, 1.5)).toBe(0.95)
    expect(out(0.8, 1.5)).toBe(0.8)
  })
})
describe('timeline', () => {
  test('the minimum lasts until the images took their turns after the intro and the lull', () => {
    const {image, intro, lull, minimum} = fusionTiming
    expect(lull).toBeGreaterThan(0)
    expect(minimum).toBe(intro + lull + minimumTurns * image)
    expect(nextTurn(minimum)).toBe(minimum)
    expect(imageAt(minimum - image / 2, 2)).toMatchObject({
      turn: introTurns + minimumTurns - 1,
      clarity: 1,
    })
  })
  test('after the lull, the images surface one after another, over and over', () => {
    const {image, intro} = fusionTiming
    const first = firstTurn()
    expect(imageAt(intro - 0.1, 2)).toBeUndefined()
    expect(imageAt(intro + 0.1, 2)).toBeUndefined()
    expect(imageAt(first - 0.001, 2)).toBeUndefined()
    expect(imageAt(first + image / 2, 2)).toEqual({
      index: 0,
      turn: introTurns,
      clarity: 1,
    })
    expect(imageAt(first + image * 1.5, 2)).toMatchObject({
      index: 1,
      turn: introTurns + 1,
      clarity: 1,
    })
    expect(imageAt(first + 0.001, 2)!.clarity).toBeLessThan(0.05)
  })
  test('the ring of silk’s shockwave rings through the lull as the landing’s, and every image after it gets one of the brewing’s', () => drawing(everyMoment, () => {
    const {image, intro} = fusionTiming
    const first = firstTurn()
    const lull = first - fusionTiming.imageLead - 0.05
    const lulling = portalEnvelope(lull, undefined, undefined, fusionTiming, pair)
    expect(lulling.image).toBeUndefined()
    expect(lulling.pulse).toBeCloseTo(lull - intro, 9)
    expect(lulling.pulseStrength).toBe(feel.rings.landing.strength)
    expect(lulling.pulseMoment).toBe('landing')
    expect(portalEnvelope(intro - 0.05, undefined, undefined, fusionTiming, pair).pulseMoment).toBe('catch')
    const surfacing = portalEnvelope(first + 0.1, undefined, undefined, fusionTiming, pair)
    expect(surfacing.pulse).toBeCloseTo(0.1, 9)
    expect(surfacing.pulseStrength).toBe(feel.rings.brewing.strength)
    expect(surfacing.pulseMoment).toBe('brewing')
    expect(portalEnvelope(first + image + 0.2, undefined, undefined, fusionTiming, pair).pulse).toBeCloseTo(0.2, 9)
    // Without a lull, the landing’s shockwave stands in for the first image’s.
    const hasty = {
      ...fusionTiming,
      lull: 0,
    }
    expect(portalEnvelope(intro + 0.1, undefined, undefined, hasty, pair).pulseStrength).toBe(feel.rings.landing.strength)
    expect(portalEnvelope(intro + 0.1, undefined, undefined, hasty, pair).pulseMoment).toBe('landing')
    expect(portalEnvelope(intro + image + 0.1, undefined, undefined, hasty, pair).pulseStrength).toBe(feel.rings.brewing.strength)
    expect(portalEnvelope(intro + image + 0.1, undefined, undefined, hasty, pair).pulseMoment).toBe('brewing')
  }))
  test('the singularity’s shockwave as it tears open is the emergence’s, the burst’s the inhalation’s, each ingredient’s beat introduces it with one of the introduction’s, the ignition’s catches them and the result’s is the climax’s', () => drawing(everyMoment, () => {
    const {beats} = rhythm
    const at = (seconds: number, outcome?: FusionOutcome, emergedAt?: number) => portalEnvelope(introSeconds(seconds, fusionTiming), outcome, emergedAt, fusionTiming, pair)
    expect(at(emergence - 0.01).pulseMoment).toBeUndefined()
    expect(at(emergence - 0.01).pulseStrength).toBe(0)
    // Each ages in seconds, however long the intro is stretched.
    for (const seconds of [emergence + 0.01, tornOpen, implosion - 0.1]) {
      expect(at(seconds).pulse).toBeCloseTo(introSeconds(seconds - emergence, fusionTiming), 9)
      expect(at(seconds).pulseMoment).toBe('emergence')
      expect(at(seconds).pulseStrength).toBe(feel.rings.emergence.strength)
    }
    expect(at(implosion + 0.1).pulse).toBeCloseTo(introSeconds(0.1, fusionTiming), 9)
    expect(at(implosion + 0.1).pulseMoment).toBe('inhalation')
    expect(at(implosion + 0.1).pulseStrength).toBe(feel.rings.inhalation.strength)
    for (const beat of beats.slice(0, -1)) {
      expect(at(beat + 0.1).pulse).toBeCloseTo(introSeconds(0.1, fusionTiming), 9)
      expect(at(beat + 0.1).pulseMoment).toBe('introduction')
    }
    expect(at(ignition + 0.1).pulse).toBeCloseTo(introSeconds(0.1, fusionTiming), 9)
    expect(at(ignition + 0.1).pulseMoment).toBe('catch')
    const success = {
      kind: 'success' as const,
      at: fusionTiming.minimum,
    }
    const emergedAt = success.at + fusionTiming.climax
    const climax = portalEnvelope(emergedAt + 0.2, success, emergedAt, fusionTiming, pair)
    expect(climax.pulse).toBeCloseTo(0.2, 9)
    expect(climax.pulseMoment).toBe('climax')
  }))
  test('every shockwave runs out of the disc as it was the moment it left the rim, however the disc swells, shrinks or vanishes after, a beat’s as its kick threw it out and the vanish’s as Last Signal begins', () => drawing(everyMoment, () => {
    const {climax, delivery, fizzle, intro, minimum} = fusionTiming
    const {beats} = rhythm
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    // It has only emerged from the moment it did on, however early it is told when.
    const at = (elapsed: number) => portalEnvelope(elapsed, success, emergedAt, fusionTiming, pair)
    expect(at(minimum + climax / 2)).toEqual(portalEnvelope(minimum + climax / 2, success, undefined, fusionTiming, pair))
    // The landing’s leaves the disc before the blaze swells it, and runs on out of that disc as it shrinks back.
    for (const since of [0.08, 0.41]) {
      const landing = at(intro + since)
      expect(landing.pulseMoment).toBe('landing')
      expect(landing.pulseSize).toBeCloseTo(at(intro).size, 4)
    }
    expect(at(intro + 0.08).size).toBeGreaterThan(at(intro + 0.08).pulseSize * 1.2)
    // The emergence’s leaves the singularity still tearing open, so it runs out of the disc that opens to, which grows on as it feeds.
    const torn = introSeconds(tornOpen, fusionTiming)
    const emerged = introSeconds(emergence + 0.01, fusionTiming)
    expect(at(emerged).size).toBeLessThan(at(torn).size / 2)
    for (const elapsed of [emerged, torn + 0.3]) {
      expect(at(elapsed).pulseMoment).toBe('emergence')
      expect(at(elapsed).pulseSize).toBeCloseTo(at(torn).size, 9)
      expect(at(elapsed).pulseSwell).toBeCloseTo(at(elapsed).size / at(torn).size, 9)
    }
    expect(at(torn + 0.9).size).toBeGreaterThan(at(torn + 0.9).pulseSize * 1.4)
    // The inhalation’s leaves the ember as it bursts, before it pops wide.
    const burst = introSeconds(implosion, fusionTiming)
    expect(at(burst + 0.05).pulseSize).toBeCloseTo(at(burst).size, 4)
    expect(at(burst + 0.05).size).toBeGreaterThan(at(burst + 0.05).pulseSize * 3)
    // A beat’s leaves the ember as its kick threw it out.
    const beat = introSeconds(beats[0], fusionTiming)
    expect(at(beat + 0.1).pulseMoment).toBe('introduction')
    expect(at(beat + 0.1).pulseSize).toBeCloseTo(at(beat).size, 4)
    expect(at(beat + 0.1).pulseSize).toBeGreaterThan(at(beat - 0.01).size + 0.15)
    // The climax’s runs on while the disc settles from the blaze the result flips out with.
    const settling = at(emergedAt + 0.6)
    expect(settling.pulseMoment).toBe('climax')
    expect(settling.size).toBeLessThan(settling.pulseSize * 0.65)
    expect(settling.pulseSize).toBeCloseTo(at(emergedAt).size, 4)
    // The vanish’s leaves the round disc, not the wider beam it flattens into.
    const vanishing = at(emergedAt + delivery + 0.6)
    expect(vanishing.pulseMoment).toBe('vanish')
    expect(vanishing.pulseSize).toBeCloseTo(at(emergedAt + delivery).size, 4)
    expect(vanishing.size).toBeGreaterThan(vanishing.pulseSize * 1.2)
    // The recoil’s leaves the disc before it shudders, and a fizzle’s pop the disc before it dies away.
    const canceledAt = firstTurn() + 0.3
    const broken = {
      kind: 'failure' as const,
      at: nextTurn(canceledAt),
    }
    const recoil = portalEnvelope(canceledAt + handover + 0.03, broken, undefined, fusionTiming, pair, canceledAt)
    expect(recoil.pulse).toBeCloseTo(0.03, 9)
    expect(recoil.pulseSize).toBeCloseTo(portalEnvelope(canceledAt + handover, broken, undefined, fusionTiming, pair, canceledAt).size, 4)
    expect(Math.abs(recoil.size / recoil.pulseSize - 1)).toBeGreaterThan(0.1)
    const failed = {
      kind: 'failure' as const,
      at: minimum,
    }
    const pop = minimum + fizzle * 0.55
    const popped = portalEnvelope(pop + 0.3, failed, undefined, fusionTiming, pair)
    expect(popped.pulse).toBeCloseTo(0.3, 9)
    expect(popped.pulseSize).toBeCloseTo(portalEnvelope(pop, failed, undefined, fusionTiming, pair).size, 4)
    expect(popped.size).toBeLessThan(popped.pulseSize / 2)
    // However long the intro is stretched, a beat’s ages in seconds, so it still leaves the ember as its kick threw it out.
    const stretched = {
      ...fusionTiming,
      intro: intro * 2,
    }
    const slowBeat = introSeconds(beats[0], stretched)
    const slow = portalEnvelope(slowBeat + 0.2, undefined, undefined, stretched, pair)
    expect(slow.pulse).toBeCloseTo(0.2, 9)
    expect(slow.pulseSize).toBeCloseTo(portalEnvelope(slowBeat, undefined, undefined, stretched, pair).size, 4)
  }))
  test('the confluence swells the disc, so the marbling reads, which needs two images to marble', () => {
    const {climax, minimum} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const size = (images: number) => portalEnvelope(minimum + climax / 2, success, undefined, fusionTiming, images).size
    expect(size(pair) / size(1)).toBeCloseTo(1.4, 9)
  })
  test('the turn the outcome falls on, or the first after it, sends out the consumption’s shockwave, as faint as the feel has it, while every turn before it sends out the brewing’s', () => drawing({consumption: shockwave}, () => {
    const {image, minimum} = fusionTiming
    const onBeat = {
      kind: 'success' as const,
      at: minimum,
    }
    const before = portalEnvelope(minimum - 0.2, onBeat, undefined, fusionTiming, pair)
    expect(before.pulse).toBeCloseTo(image - 0.2, 9)
    expect(before.pulseMoment).toBe('brewing')
    for (const since of [0, 0.2, image - 0.1]) {
      const consumed = portalEnvelope(minimum + since, onBeat, undefined, fusionTiming, pair)
      expect(consumed.pulse).toBeCloseTo(since, 9)
      expect(consumed.pulseMoment).toBe('consumption')
      expect(consumed.pulseStrength).toBe(feel.rings.consumption.strength)
      expect(consumed.beatPulse).toBe(1)
    }
    // An outcome between two turns consumes the satellites on the next one.
    const between = {
      kind: 'success' as const,
      at: minimum + 0.7,
    }
    expect(portalEnvelope(between.at + 0.1, between, undefined, fusionTiming, pair).pulseMoment).toBe('brewing')
    const next = portalEnvelope(minimum + image + 0.1, between, undefined, fusionTiming, pair)
    expect(next.pulse).toBeCloseTo(0.1, 9)
    expect(next.pulseMoment).toBe('consumption')
    // Without an outcome, every turn is the brewing’s.
    expect(portalEnvelope(minimum + 0.2, undefined, undefined, fusionTiming, pair).pulseMoment).toBe('brewing')
  }))
  test('an outcome right on a turn falls on it however its seconds were added up, which a pulse of no binary fraction leaves a rounding error apart: the turn consumes the satellites, surfaces no image and has no beat of its own', () => drawing({consumption: shockwave}, () => {
    const {image, imageLead} = fusionTiming
    for (let turn = 0; turn < 12; turn++) {
      let added = firstTurn()
      for (let step = 0; step < turn; step++) {
        added += image
      }
      // counted from the first turn, in pulses from the strike, added up turn by turn, and typed, like 12 s for the fifth
      const ways = [turnStart(turn), (firstTurn() / fusionPulse + turn) * fusionPulse, added, ...turn === 4 ? [12] : []]
      for (const at of ways) {
        expect(turnAt(at)).toBe(turn)
        expect(turnFrom(at)).toBe(turn)
        expect(nextTurn(at)).toBeCloseTo(turnStart(turn), 9)
        const outcome = {
          kind: 'success' as const,
          at,
        }
        const climaxing = portalEnvelope(at + 0.05, outcome, undefined, fusionTiming, pair)
        expect(climaxing.pulseMoment).toBe('consumption')
        expect(climaxing.pulse).toBeCloseTo(0.05, 9)
        expect(climaxing.flare ?? 0).toBe(0)
        expect(whippedAt(at + 0.05, fusionTiming, at)).toBeCloseTo(feel.whip * turn, 9)
        expect(portalEnvelope(at - imageLead / 2, outcome, undefined, fusionTiming, pair).image?.clarity ?? 0).toBe(0)
      }
    }
  }))
  test('once the result is out, the portal settles to its delivery size, flattens to a line and pinches off into a dot, its last shockwave outliving it as bright as ever', () => drawing({vanish: shockwave}, () => {
    const {climax, delivery, minimum, vanish} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const at = (after: number) => portalEnvelope(emergedAt + after, success, emergedAt, fusionTiming, pair)
    // It blazes up as the result flips out and settles to the delivery size within half a second, where it holds until the vanish.
    expect(at(0).size).toBeGreaterThan(1.4)
    for (const after of [0.6, delivery / 2, delivery - 0.01]) {
      expect(at(after).size).toBeCloseTo(feel.deliverySize, 1)
    }
    expect(at(delivery - 0.01).size).toBeCloseTo(feel.deliverySize, 2)
    const kept = feel.deliverySize
    try {
      feel.deliverySize = 0.5
      expect(at(delivery - 0.01).size).toBeCloseTo(0.5, 2)
    } finally {
      feel.deliverySize = kept
    }
    expect(at(delivery - 0.01).signal).toBeUndefined()
    expect(at(delivery).signal?.progress).toBeCloseTo(0, 10)
    const beam = at(delivery + 0.54 * vanish)
    expect(beam.signal).toMatchObject({
      width: 1.27,
      height: 0,
      charge: 0,
    })
    expect(beam.size).toBeCloseTo(feel.deliverySize * 1.27, 3)
    // A quarter of the way through the horizontal collapse, smoothstep has covered 5/32 of the way.
    expect(at(delivery + 0.625 * vanish).signal?.width).toBeCloseTo(1.27 * 27 / 32, 10)
    expect(at(delivery + 0.69 * vanish).size).toBeCloseTo(beam.size / 2, 3)
    const dot = at(delivery + 0.85 * vanish)
    expect(dot.signal?.width).toBe(0)
    expect(dot.signal?.charge).toBeGreaterThan(0)
    expect(dot.size).toBeGreaterThan(0)
    expect(dot.size).toBeLessThan(beam.size / 10)
    expect(at(vanished()).signal?.progress).toBe(1)
    expect(at(vanished()).size).toBe(0)
    expect(at(vanished() + 0.5).size).toBe(0)
    // The shockwave has its own life and brightness even once the dot is gone.
    expect(at(delivery - 0.01).pulseMoment).toBe('climax')
    const vanishing = at(delivery + 0.1)
    expect(vanishing.pulse).toBeCloseTo(0.1, 9)
    expect(vanishing.pulseMoment).toBe('vanish')
    expect(vanishing.pulseSize).toBeCloseTo(at(delivery).size, 4)
    expect(vanishing.beatPulse).toBe(0)
    for (const after of [delivery + 1e-9, delivery + vanish / 2, vanished() - 0.01, vanished(), vanished() + 0.5]) {
      expect(at(after).pulseMoment).toBe('vanish')
      expect(at(after).pulseStrength).toBe(feel.rings.vanish.strength)
    }
  }))
  test('Last Signal follows the actual delivery, even without a vanish ring, and never plays on a fizzle', () => drawing({vanish: noneRing}, () => {
    const {climax, delivery, minimum, vanish} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax + 1.7
    const during = emergedAt + delivery + 0.4 * vanish
    const closing = portalEnvelope(during, success, emergedAt, fusionTiming, pair)
    expect(closing.pulseMoment).toBe('climax')
    expect(closing.signal?.progress).toBeCloseTo(0.4, 10)
    expect(closing.signal?.unit).toBeCloseTo(feel.deliverySize, 3)
    expect(closing.signal?.unit).not.toBeCloseTo(closing.pulseSize)
    expect(portalEnvelope(during, success, undefined, fusionTiming, pair).signal).toBeUndefined()
    expect(portalEnvelope(minimum + 0.5, {
      kind: 'failure',
      at: minimum,
    }, undefined, fusionTiming, pair).signal).toBeUndefined()
    const instant = portalEnvelope(emergedAt + delivery, success, emergedAt, {
      ...fusionTiming,
      vanish: 0,
    }, pair)
    expect(instant.size).toBe(0)
    expect(instant.energy).toBe(0)
    expect(instant.light).toBe(0)
  }))
  test('the shadows of the portal’s light fall fully until the climax, fade out until the feel’s shadow end over its fade-out, though from no sooner than the climax begins, and are gone from then on, while a fizzle and a recoil keep them', () => {
    const {climax, delivery, fizzle, intro, minimum} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const shadow = (elapsed: number, outcome: FusionOutcome = success, canceledAt?: number) => portalEnvelope(elapsed, outcome, outcome.kind === 'success' && elapsed >= emergedAt ? emergedAt : undefined, fusionTiming, pair, canceledAt).shadow ?? 1
    const kept = {
      start: feel.shadowStart,
      fadingIn: feel.shadowFadeIn,
      end: feel.shadowEnd,
      fading: feel.shadowFadeOut,
    }
    try {
      // Falling fully from the portal opening on, only their fade-out shows.
      feel.shadowStart = 0
      feel.shadowFadeIn = 0
      for (const elapsed of [introSeconds(tornOpen + 0.1, fusionTiming), introSeconds(implosion + 0.1, fusionTiming), intro + 0.1, minimum - 0.1, minimum]) {
        expect(shadow(elapsed)).toBe(1)
      }
      // as the game has them, then fading out over the end of the climax, over the delivery and over the start of the vanish, each from no sooner than the climax begins
      for (const [end, fading] of [[kept.end, kept.fading], [1.2, 0.5], [2, 1], [3, 0.4]]) {
        feel.shadowEnd = end
        feel.shadowFadeOut = fading
        const from = minimum + Math.max(0, end - fading)
        const span = minimum + end - from
        expect(shadow(Math.max(minimum, from - 0.01))).toBe(1)
        expect(shadow(from + span / 2)).toBeCloseTo(0.5, 9)
        // It fades without a jolt as it starts or ends.
        expect(shadow(from + span * 0.05)).toBeGreaterThan(0.98)
        expect(shadow(from + span * 0.95)).toBeLessThan(0.02)
        expect(shadow(minimum + end + 1e-6)).toBe(0)
      }
      // Gone, they stay gone while the portal delivers the result and vanishes.
      feel.shadowEnd = kept.end
      feel.shadowFadeOut = kept.fading
      for (const elapsed of [emergedAt - 0.01, emergedAt + 0.1, emergedAt + delivery + 0.1, emergedAt + vanished()]) {
        expect(shadow(elapsed)).toBe(0)
      }
      // A fade-out reaching back before the climax begins fades from then on, as the portal can’t see the climax coming.
      feel.shadowEnd = 0.5
      feel.shadowFadeOut = 2
      expect(shadow(minimum)).toBe(1)
      expect(shadow(minimum + 0.25)).toBeCloseTo(0.5, 9)
      expect(shadow(minimum + 0.5 + 1e-6)).toBe(0)
      // Without a fade-out, they drop at their end, as the climax begins at an end of 0 s.
      feel.shadowFadeOut = 0
      expect(shadow(minimum + 0.5 - 1e-6)).toBe(1)
      expect(shadow(minimum + 0.5 + 1e-6)).toBe(0)
      feel.shadowEnd = 0
      expect(shadow(minimum + 1e-6)).toBe(0)
    } finally {
      feel.shadowStart = kept.start
      feel.shadowFadeIn = kept.fadingIn
      feel.shadowEnd = kept.end
      feel.shadowFadeOut = kept.fading
    }
    const failed = {
      kind: 'failure' as const,
      at: minimum,
    }
    for (const since of [0.1, fizzle / 2, fizzle]) {
      expect(shadow(minimum + since, failed)).toBe(1)
    }
    const canceledAt = firstTurn() + 0.3
    expect(shadow(canceledAt + 0.2, {
      kind: 'failure',
      at: nextTurn(canceledAt),
    }, canceledAt)).toBe(1)
  })
  test('the shadows of the portal’s light fall from the feel’s shadow start on, none before, fading in over its fade-in without a jolt, and one reaching into the climax fades under its fade-out', () => {
    const {climax, minimum} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const shadow = (elapsed: number, outcome?: FusionOutcome) => portalEnvelope(elapsed, outcome, outcome?.kind === 'success' && elapsed >= emergedAt ? emergedAt : undefined, fusionTiming, pair).shadow ?? 1
    const kept = {
      start: feel.shadowStart,
      fading: feel.shadowFadeIn,
    }
    try {
      // Starting as it opens without a fade-in, they fall fully from the start, as the envelope doesn’t even say.
      feel.shadowStart = 0
      feel.shadowFadeIn = 0
      expect(portalEnvelope(0, success, undefined, fusionTiming, pair).shadow).toBeUndefined()
      for (const [start, fading] of [[0, 0.5], [0, 2], [1.4, 1], [3, 4]]) {
        feel.shadowStart = start
        feel.shadowFadeIn = fading
        if (start > 0) {
          expect(shadow(start - 0.01, success)).toBe(0)
        }
        expect(shadow(start, success)).toBe(0)
        expect(shadow(start + fading / 2, success)).toBeCloseTo(0.5, 9)
        expect(shadow(start + fading * 0.05, success)).toBeLessThan(0.02)
        expect(shadow(start + fading * 0.95, success)).toBeGreaterThan(0.98)
        expect(shadow(start + fading + 1e-6, success)).toBe(1)
      }
      // Without a fade-in, they fall fully from their start on.
      feel.shadowStart = 1.4
      feel.shadowFadeIn = 0
      expect(shadow(1.4 - 1e-6, success)).toBe(0)
      expect(shadow(1.4 + 1e-6, success)).toBe(1)
      feel.shadowStart = 0
      feel.shadowFadeIn = minimum + feel.shadowEnd
      const halfway = minimum + (Math.max(0, feel.shadowEnd - feel.shadowFadeOut) + feel.shadowEnd) / 2
      expect(shadow(halfway, success)).toBeCloseTo(shadow(halfway) * 0.5, 9)
      expect(shadow(halfway)).toBeLessThan(1)
    } finally {
      feel.shadowStart = kept.start
      feel.shadowFadeIn = kept.fading
    }
  })
  test('each moment sends out its shockwave the way the feel has it run, as bright and as long-lived, and the beats’ ripple of bent space rides the brewing’s wherever it is', () => drawing(everyMoment, () => {
    const {climax, delivery, intro, minimum} = fusionTiming
    const {beats} = rhythm
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const at = (elapsed: number) => portalEnvelope(elapsed, success, elapsed >= emergedAt ? emergedAt : undefined, fusionTiming, pair)
    const moments = {
      emergence: introSeconds(emergence + 0.1, fusionTiming),
      inhalation: introSeconds(implosion + 0.1, fusionTiming),
      introduction: introSeconds(beats[0] + 0.1, fusionTiming),
      catch: introSeconds(ignition + 0.1, fusionTiming),
      landing: intro + 0.1,
      brewing: firstTurn() + 0.1,
      consumption: minimum + 0.1,
      climax: emergedAt + 0.2,
      vanish: emergedAt + delivery + 0.1,
    }
    const warp = (elapsed: number, swell?: number) => turnWarp(elapsed, fusionTiming, success.at, portalRadius, swell)!.front
    const beat = firstTurn() + 0.2
    const kept = structuredClone(feel.rings)
    try {
      // Every moment’s shockwave running the Shockwave’s own way at a life of ×1, or for the vanish, whose life is in seconds, as long as the Shockwave lasts, lives as long as its ring and runs out at 6 radii a second, and so does the ripple riding the brewing’s.
      for (const moment of ringMoments) {
        feel.rings[moment] = {
          ...kept[moment],
          ...shockwave.ownWay(6),
          life: moment === 'vanish' ? shockwave.lifetime : 1,
        }
      }
      const own = Object.fromEntries(ringMoments.map(moment => [moment, at(moments[moment])]))
      for (const moment of ringMoments) {
        expect(own[moment].pulseMoment).toBe(moment)
        expect(own[moment].pulseLife).toBeUndefined()
        expect(own[moment].pulseWay).toEqual(shockwave.ownWay(6))
      }
      expect(warp(beat)).toBeCloseTo(portalRadius * (1 + 0.2 * 6) / beatReach, 12)
      for (const [index, moment] of ringMoments.entries()) {
        feel.rings[moment] = {
          ...kept[moment],
          linked: index % 2 === 0,
          start: 0.3 + index * 0.2,
          end: 0.8 + index * 0.45,
          duration: 0.2 + index * 0.1,
          curve: tweenCurves[index % tweenCurves.length],
          superellipse: index - 3,
          elasticness: index / 10,
          strength: 0.2 + index * 0.3,
          life: 0.4 + index * 0.35,
        }
      }
      for (const moment of ringMoments) {
        const {design: _design, life, strength, ...way} = feel.rings[moment]
        const sent = at(moments[moment])
        expect(sent.pulseMoment).toBe(moment)
        expect(sent.pulse).toBe(own[moment].pulse)
        // the vanish’s life in seconds of the ring drawing it
        expect(sent.pulseLife).toBe(moment === 'vanish' ? life / shockwave.lifetime : life)
        expect(sent.pulseWay).toEqual(way)
        expect(sent.pulseStrength).toBeCloseTo(own[moment].pulseStrength / kept[moment].strength * strength, 12)
        expect(sent.pulseSize).toBe(own[moment].pulseSize)
      }
      // The ripple rides the brewing’s shockwave wherever its body is along its way.
      expect(warp(beat)).toBeCloseTo(portalRadius * shockwave.travel(0.2, feel.rings.brewing).body / beatReach, 12)
      feel.rings.brewing = {
        ...feel.rings.brewing,
        curve: 'superellipse',
        superellipse: 1,
        duration: 0.5,
      }
      const {end, start} = feel.rings.brewing
      expect(warp(beat)).toBeCloseTo(portalRadius * lerp(start, end, Math.sqrt(1 - 0.6 ** 2)) / beatReach, 12)
      // The ripple follows the same link as the brewing ring even while traveling.
      feel.rings.brewing.linked = true
      expect(warp(beat, 1.12)).toBeCloseTo(warp(beat) * 1.12, 12)
      feel.rings.brewing = {
        ...feel.rings.brewing,
        start: 1.1,
        end: 1.1,
      }
      expect(warp(beat, 1.12)).toBeCloseTo(portalRadius * 1.1 * 1.12 / beatReach, 12)
      feel.rings.brewing.linked = false
      expect(warp(beat, 1.12)).toBeCloseTo(portalRadius * 1.1 / beatReach, 12)
      // Linked rings track the disc’s horizontal radius, even as the screen flattens to a wider line.
      const consumed = at(minimum + 0.2)
      expect(consumed.pulseMoment).toBe('consumption')
      expect(consumed.pulseSwell).toBeCloseTo(consumed.size / consumed.pulseSize, 12)
      expect(consumed.pulseSwell).toBeGreaterThan(1.1)
      expect(at(emergedAt + 0.5).pulseSwell).toBeLessThan(0.65)
      const screen = at(emergedAt + delivery + 0.6)
      expect(screen.pulseMoment).toBe('vanish')
      expect(screen.pulseSwell).toBeCloseTo(screen.size / screen.pulseSize, 12)
      expect(screen.pulseSwell).toBeGreaterThan(1.2)
      // The recoil’s is none of the moments’ and runs its own way.
      const canceledAt = intro + 0.3
      const recoil = portalEnvelope(canceledAt + handover + 0.1, {
        kind: 'failure',
        at: nextTurn(canceledAt),
      }, undefined, fusionTiming, pair, canceledAt)
      expect(recoil.pulseMoment).toBeUndefined()
      expect(recoil.pulseWay).toBeUndefined()
    } finally {
      feel.rings = kept
    }
  }))
  test('a shockwave breaking into the lull is none of the moments’: neither the recoil’s of a fusion broken off, which leaves the rim a moment after the jolt, nor a fizzle’s pop, until which the shockwave in flight as it failed runs on, and the fizzle has no vanish', () => {
    const {fizzle, intro} = fusionTiming
    const canceledAt = intro + 0.3
    const broken = {
      kind: 'failure' as const,
      at: nextTurn(canceledAt),
    }
    // The landing’s runs on until the recoil’s leaves the rim.
    const jolted = portalEnvelope(canceledAt + handover / 2, broken, undefined, fusionTiming, pair, canceledAt)
    expect(jolted.pulseMoment).toBe('landing')
    expect(jolted.pulse).toBeCloseTo(0.3 + handover / 2, 9)
    const recoil = portalEnvelope(canceledAt + handover + 0.1, broken, undefined, fusionTiming, pair, canceledAt)
    expect(recoil.pulse).toBeCloseTo(0.1, 9)
    expect(recoil.pulseMoment).toBeUndefined()
    const failed = {
      kind: 'failure' as const,
      at: intro + 0.2,
    }
    const failing = portalEnvelope(failed.at + 0.1, failed, undefined, fusionTiming, pair)
    expect(failing.pulseMoment).toBe('landing')
    expect(failing.pulse).toBeCloseTo(0.3, 9)
    expect(failing.pulseStrength).toBe(feel.rings.landing.strength)
    for (const since of [fizzle * 0.7, fizzle]) {
      expect(portalEnvelope(failed.at + since, failed, undefined, fusionTiming, pair).pulseMoment).toBeUndefined()
    }
  })
  test('a moment that sends out no shockwave, drawing none or as faint as nothing, leaves the one before it running', () => drawing({
    consumption: noneRing,
    vanish: noneRing,
  }, () => {
    const {climax, delivery, image, lull, minimum} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const at = (elapsed: number) => portalEnvelope(elapsed, success, emergedAt, fusionTiming, pair)
    // A consumption and a vanish drawing none leave the last brewing’s and the climax’s running.
    const consumed = at(minimum + 0.1)
    expect(consumed.pulseMoment).toBe('brewing')
    expect(consumed.pulse).toBeCloseTo(image + 0.1, 9)
    expect(consumed.pulseSize).toBeCloseTo(at(minimum - image).size, 4)
    const vanishing = at(emergedAt + delivery + 0.1)
    expect(vanishing.pulseMoment).toBe('climax')
    expect(vanishing.pulse).toBeCloseTo(delivery + 0.1, 9)
    expect(vanishing.pulseSize).toBeCloseTo(at(emergedAt).size, 4)
    // A brewing as faint as nothing leaves the landing’s running through every turn.
    const kept = structuredClone(feel.rings)
    try {
      feel.rings.brewing.strength = 0
      const faint = at(firstTurn() + image + 0.1)
      expect(faint.pulseMoment).toBe('landing')
      expect(faint.pulse).toBeCloseTo(lull + image + 0.1, 9)
      expect(faint.pulseStrength).toBe(feel.rings.landing.strength)
    } finally {
      feel.rings = kept
    }
  }))
  test('the latest shockwave knows when the next one takes over, as far as the portal can foresee it, to die away its own way before', () => {
    const {climax, image, intro, lull, minimum} = fusionTiming
    const {beats} = rhythm
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    /** when the shockwave in flight `elapsed` seconds in, living `lasting` seconds by itself, is taken over, the result flipping out as the climax ends unless it is `late` */
    const over = (elapsed: number, lasting: number, {canceledAt, late = false, outcome = success}: {
      canceledAt?: number
      late?: boolean
      outcome?: FusionOutcome
    } = {}) => handedOver(elapsed, outcome, !late && outcome.kind === 'success' && elapsed >= emergedAt ? emergedAt : undefined, fusionTiming, pair, canceledAt, lasting)
    // The inhalation takes over at the burst only if it sends out a ring. Otherwise the first introduction is next, if it sends out one.
    const opening = introSeconds(emergence + 0.1, fusionTiming)
    drawing({
      inhalation: noneRing,
      introduction: shockwave,
    }, () => {
      expect(over(opening, 2)).toBeUndefined()
      expect(over(opening, 3)).toBeCloseTo(introSeconds(beats[0] - emergence, fusionTiming), 9)
    })
    drawing({inhalation: shockwave}, () => {
      expect(over(opening, 2)).toBeCloseTo(introSeconds(implosion - emergence, fusionTiming), 9)
    })
    const beat = introSeconds(beats[0], fusionTiming)
    drawing({introduction: shockwave}, () => {
      expect(over(beat + 0.1, 2)).toBeCloseTo(introSeconds(beats[1] - beats[0], fusionTiming), 9)
    })
    expect(over(intro + 0.1, 1.25)).toBeUndefined()
    expect(over(intro + 0.1, 2)).toBeCloseTo(lull, 9)
    // None takes over once its life is over.
    expect(over(intro + 1.4, 1.25)).toBeUndefined()
    // A consumption drawing none has the last brewing’s run on until the result flips out as the climax ends, which a late result has it expect any moment.
    const lastTurn = minimum - image
    drawing({consumption: noneRing}, () => {
      expect(over(lastTurn + 0.1, 4)).toBeCloseTo(image + climax, 9)
      expect(over(emergedAt + 0.2, 4, {late: true})).toBeCloseTo(image + climax + 0.2, 9)
    })
    drawing({consumption: shockwave}, () => {
      expect(over(lastTurn + 0.1, 4)).toBeCloseTo(image, 9)
    })
    // It can’t foresee the player breaking the fusion off, but once they have, the recoil’s leaves the rim a moment late for it.
    const canceledAt = firstTurn() + 0.3
    const broken = {
      kind: 'failure' as const,
      at: nextTurn(canceledAt),
    }
    expect(over(canceledAt - 0.01, 1.25, {outcome: broken})).toBeUndefined()
    expect(over(canceledAt + 0.01, 1.25, {
      outcome: broken,
      canceledAt,
    })).toBeCloseTo(0.3 + handover, 9)
    // A fizzle’s pop takes over from the shockwave in flight as it failed.
    const failed = {
      kind: 'failure' as const,
      at: firstTurn() + 0.2,
    }
    expect(over(failed.at + 0.1, 2, {outcome: failed})).toBeCloseTo(0.2 + 0.55 * fusionTiming.fizzle, 9)
  })
  test('every image starts surfacing its lead ahead of its beat, front-loaded, so it is coming clear as the beat hits, but none whose beat falls on the outcome', () => {
    const {image, imageLead} = fusionTiming
    const first = firstTurn()
    const shown = (elapsed: number, outcome?: FusionOutcome) => portalEnvelope(elapsed, outcome, undefined, fusionTiming, pair).image
    const clarity = (elapsed: number, outcome?: FusionOutcome) => shown(elapsed, outcome)?.clarity ?? 0
    const turnOf = (elapsed: number) => {
      const turning = shown(elapsed)
      return turning && 'turn' in turning ? turning.turn : undefined
    }
    for (let turn = 0; turn < minimumTurns; turn++) {
      const beat = first + turn * image
      expect(turnOf(beat - imageLead - 0.01)).not.toBe(turnOf(beat))
      expect(turnOf(beat - imageLead + 0.001)).toBe(turnOf(beat))
      expect(clarity(beat - imageLead + 0.001)).toBeLessThan(0.05)
      // More of it than the share of its fade-in it has had.
      expect(clarity(beat)).toBeGreaterThan(imageLead / (surfacingShare * image))
    }
    const outcome: FusionOutcome = {
      kind: 'success',
      at: first + minimumTurns * image,
    }
    expect(clarity(outcome.at - imageLead / 2, outcome)).toBe(0)
    expect(clarity(outcome.at, outcome)).toBe(0)
  })
  test('every image sinks away evenly over the fade-out, gone the gap before the next one starts to surface, and a cut without a fade-out', () => {
    const {image, imageLead} = fusionTiming
    const first = firstTurn()
    for (const [imageFadeout, imageGap] of [[fusionTiming.imageFadeout, fusionTiming.imageGap], [0.6, 0.3], [0, 0.5]] as const) {
      const timing = {
        ...fusionTiming,
        imageFadeout,
        imageGap,
      }
      const clarity = (elapsed: number) => portalEnvelope(elapsed, undefined, undefined, timing, pair).image?.clarity ?? 0
      for (let turn = 0; turn < minimumTurns - 1; turn++) {
        const gone = first + (turn + 1) * image - imageLead - imageGap
        expect(clarity(gone - imageFadeout - 0.001)).toBe(1)
        if (imageFadeout > 0) {
          expect(clarity(gone - imageFadeout / 2)).toBeCloseTo(0.5, 9)
        }
        // Without a gap, the next one surfaces right as it is gone.
        if (imageGap > 0) {
          expect(clarity(gone + 0.001)).toBe(0)
          expect(clarity(gone + imageGap - 0.001)).toBe(0)
        }
        expect(clarity(gone + imageGap + 0.05)).toBeGreaterThan(0)
      }
    }
  })
  test('every image surfaces turned back by its whole whip and lands upright once it whipped around after its beat, however far that is, while the vortex keeps every whip', () => {
    const {image} = fusionTiming
    const first = firstTurn()
    for (const whip of [Math.PI, Math.PI * 2, Math.PI * 3]) {
      for (let turn = 0; turn < minimumTurns; turn++) {
        const beat = first + turn * image
        expect(twistAt(-0.05, whip)).toBeCloseTo(-whip, 9)
        expect(twistAt(0, whip)).toBeCloseTo(-whip, 9)
        expect(twistAt(0.7, whip)).toBe(-0)
        // The vortex has whipped once for every beat by the end of each whip, and never turns back.
        expect(whippedAt(beat + 0.7, fusionTiming, Infinity, whip)).toBeCloseTo(whip * (turn + 1), 9)
        expect(whippedAt(beat + 0.69, fusionTiming, Infinity, whip)).toBeGreaterThan(whippedAt(beat + 0.01, fusionTiming, Infinity, whip))
      }
    }
    // The shown image whips on its beat, from before it while it surfaces ahead of it.
    const twist = (elapsed: number) => portalEnvelope(elapsed, undefined, undefined, fusionTiming, pair).twist ?? 0
    expect(twist(first - fusionTiming.imageLead / 2)).toBeCloseTo(-feel.whip, 9)
    expect(twist(first + 0.35)).toBeGreaterThan(-feel.whip)
    expect(twist(first + 0.8)).toBeCloseTo(0, 9)
  })
  test('the portal’s light flares on the beat of every turn and sags toward the next, and a climax beginning on a beat lets the last one die away', () => {
    const {image} = fusionTiming
    const first = firstTurn()
    const light = (elapsed: number) => portalEnvelope(elapsed, undefined, undefined, fusionTiming, pair).light
    const peak = light(first + 1e-6)
    for (let turn = 0; turn < minimumTurns; turn++) {
      const beat = first + turn * image
      // The landing’s blaze still dies away under the first.
      expect(light(beat + 1e-6)).toBeCloseTo(peak, 0)
      // It flares up to the feel’s beat light, clearly out of whatever it was just before, even ahead of the first beat, where it has not sagged yet.
      expect(light(beat + 0.01)).toBeCloseTo(feel.beatLight, -1)
      expect(light(beat + 0.01)).toBeGreaterThan(light(beat - 0.01) * 1.25)
      expect(light(beat + image - 0.05)).toBeLessThan(light(beat + 0.2))
    }
    const success = {
      kind: 'success' as const,
      at: first + minimumTurns * image,
    }
    expect(portalEnvelope(success.at + 0.01, success, undefined, fusionTiming, pair).light).toBeLessThan(light(success.at - 0.01) * 1.5)
  })
  test('the portal brews after its intro, closes after the result is out and dies down when it fizzles', () => {
    // It swells while an image shows clearly, once it has surfaced and before it starts sinking back.
    const {image, imageFadeout, imageGap, imageLead} = fusionTiming
    const shown = portalEnvelope(firstTurn() - imageLead + (image * surfacingShare + image - imageGap - imageFadeout) / 2, undefined, undefined, fusionTiming, pair)
    expect(shown.image?.clarity).toBe(1)
    expect(shown.size).toBeGreaterThan(1.1)
    const success = {
      kind: 'success' as const,
      at: fusionTiming.minimum,
    }
    const climax = portalEnvelope(success.at + fusionTiming.climax / 2, success, undefined, fusionTiming, pair)
    expect(climax.image).toMatchObject({result: true})
    const emergedAt = success.at + fusionTiming.climax
    expect(portalEnvelope(emergedAt, success, emergedAt, fusionTiming, pair).flash).toBeGreaterThan(0.8)
    expect(portalEnvelope(emergedAt + vanished(), success, emergedAt, fusionTiming, pair).size).toBe(0)
    const failure = {
      kind: 'failure' as const,
      at: fusionTiming.intro,
    }
    const fizzled = portalEnvelope(failure.at + fusionTiming.fizzle, failure, undefined, fusionTiming, pair)
    expect(fizzled.size).toBe(0)
    expect(fizzled.embers).toBe(1)
  })
  test('the portal’s light shines on moderately through the delivery and goes out smoothly by the time the portal closes, along with it through its vanish or after its fizzle', () => {
    const {climax, delivery, fizzle, vanish} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: fusionTiming.minimum,
    }
    const emergedAt = success.at + climax
    const failure = {
      kind: 'failure' as const,
      at: fusionTiming.intro,
    }
    const runs = [
      [emergedAt, emergedAt + vanished(), (elapsed: number) => portalEnvelope(elapsed, success, emergedAt, fusionTiming, pair).light],
      [failure.at, failure.at + fizzle, (elapsed: number) => portalEnvelope(elapsed, failure, undefined, fusionTiming, pair).light],
      // broken off, which recoils with a blaze of its own
      [failure.at, failure.at + fizzle, (elapsed: number) => portalEnvelope(elapsed, failure, undefined, fusionTiming, pair, failure.at - 0.4).light],
    ] as const
    for (const [from, end, light] of runs) {
      expect(light(from + 0.05)).toBeGreaterThan(10)
      // The last frame before the portal closes is as good as dark already.
      expect(light(end - 1 / 60)).toBeLessThan(0.05)
      expect(light(end)).toBe(0)
      expect(light(end + 1)).toBe(0)
    }
    // Through the delivery, it shines on moderately once its blaze has died down, until the vanish dims it along with the disc.
    const [[from, end, light]] = runs
    expect(light(from + delivery - 0.01)).toBeGreaterThan(10)
    expect(light(from + delivery - 0.01)).toBeLessThan(25)
    expect(light(from + delivery + vanish / 2)).toBeLessThan(light(from + delivery) * 0.65)
    // Delivered, which doesn’t flicker like the fizzle, it dims frame by frame at 60 frames per second without a step.
    let previous = light(from)
    for (let elapsed = from + 1 / 60; elapsed <= end; elapsed += 1 / 60) {
      const current = light(elapsed)
      expect(current).toBeLessThanOrEqual(previous)
      expect(previous - current).toBeLessThan(Math.max(1, previous * 0.15))
      previous = current
    }
    // Until the outcome is in, it shines as it always did.
    const brewed = brewing(10, fusionTiming, 2)
    expect(portalEnvelope(10, undefined, undefined, fusionTiming, pair).light).toBe(brewed.light)
  })
})
describe('rhythm', () => {
  test('every peak of the ceremony falls on the pulse: the burst, the ignition, the landing, every turn and the result flipping out, and so do the vanish and the portal closing', () => {
    const {climax, delivery, image, intro, lull, minimum, vanish} = fusionTiming
    expect(introSeconds(pulse, fusionTiming)).toBe(fusionPulse)
    expect([image, lull, climax, delivery, vanish]).toEqual([fusionPulse, fusionPulse, fusionPulse, fusionPulse, fusionPulse])
    const peaks = [introSeconds(implosion, fusionTiming), introSeconds(ignition, fusionTiming), intro, firstTurn(), minimum, minimum + climax, minimum + climax + delivery, minimum + climax + vanished()]
    for (const [index, peak] of peaks.entries()) {
      expect(peak).toBeGreaterThan(index ? peaks[index - 1] : 0)
      expect(peak / fusionPulse).toBeCloseTo(Math.round(peak / fusionPulse), 9)
    }
  })
  test('inhalation pads the half-pulse introductions to a whole pulse before the whirl', () => drawing({
    inhalation: shockwave,
    introduction: shockwave,
    catch: shockwave,
  }, () => {
    for (const [ingredients, inhalation, caught] of [[2, 1, 3], [3, 1.5, 4], [4, 1, 4]]) {
      const timing = fusionTimingFor(ingredients)
      const {beats, dub, turns} = timing.rhythm
      const at = (beat: number) => portalEnvelope(beat * fusionPulse, undefined, undefined, timing, ingredients)
      expect(beats).toHaveLength(ingredients + 1)
      expect(turns).toHaveLength(ingredients)
      expect(dub).toBeLessThan(pulse / 2)
      expect(at(1 + inhalation - 0.001).image).toBeUndefined()
      expect(at(1 + inhalation - 0.001).pulseMoment).toBe('inhalation')
      for (const [index, [from, to]] of turns.entries()) {
        const start = 1 + inhalation + index / 2
        expect(introSeconds(from, timing)).toBeCloseTo(start * fusionPulse, 9)
        expect(introSeconds(to - from, timing)).toBeCloseTo(fusionPulse / 2, 9)
        expect(at(start).image).toMatchObject({
          index,
          clarity: 0,
        })
        expect(at(start + 0.25).pulseMoment).toBe('introduction')
        expect(at(start + 0.25).image).toMatchObject({
          index,
          clarity: 1,
        })
      }
      expect(beats.at(-1)).toBe(caught * pulse)
      expect(at(caught).pulseMoment).toBe('catch')
      expect(at(caught).image).toBeUndefined()
      expect(timing.intro).toBeCloseTo((caught + 1) * fusionPulse, 9)
      expect(at(caught + 1).pulseMoment).toBe('landing')
      expect(firstTurn(timing)).toBeCloseTo((caught + 2) * fusionPulse, 9)
      expect(timing.minimum).toBe(turnStart(minimumTurns, timing))
    }
  }))
  test('the intro shows the image of each ingredient once, on its beat', () => {
    for (const ingredients of [2, 3, 4]) {
      const timing = fusionTimingFor(ingredients)
      const shown: Array<number> = []
      for (let elapsed = 0; elapsed < timing.intro; elapsed += 0.005) {
        const {image} = portalEnvelope(elapsed, undefined, undefined, timing, ingredients)
        if (!(image && 'index' in image && image.clarity > 0.9 && shown.at(-1) !== image.index)) {
          continue
        }
        expect(image.turn).toBe(image.index)
        shown.push(image.index)
      }
      expect(shown).toEqual(Array.from({length: ingredients}, (_, index) => index))
    }
    // The turns after the lull count on from every turn the intro can show.
    expect(introTurns).toBe(4)
  })
})
describe('orbit', () => {
  const facing = new Quaternion
  const start = {
    position: new Vector3(...work.position),
    quaternion: facing.setFromAxisAngle(new Vector3(0, 1, 0), work.rotation),
  }
  const satellite: SatelliteOrbit = {
    index: 0,
    phase: -2.3,
    scale: 0.5,
    start,
    home: start,
  }
  test('after the intro, a work circles clear of the wall and the floor', () => {
    for (let elapsed = fusionTiming.intro; elapsed < 12; elapsed += 0.05) {
      const {position, scale} = satellitePose(frame, fusionTiming, satellite, elapsed, undefined, pose())
      expect(scale).toBe(0.5)
      expect(wallSide(position)).toBeGreaterThan(satelliteSize / 2)
      expect(position.y - satelliteSize / 2).toBeGreaterThan(0.4)
    }
  })
  test('on success, it spirals into the portal’s middle and vanishes', () => {
    const outcome = {
      kind: 'success' as const,
      at: 6,
    }
    const end = satellitePose(frame, fusionTiming, satellite, outcome.at + fusionTiming.climax, outcome, pose())
    expect(end.scale).toBe(0)
    expect(end.position.distanceTo(new Vector3(...frame.center))).toBeLessThan(1e-9)
  })
  test('on failure, the work flies back to its wall at full size', () => {
    const outcome = {
      kind: 'failure' as const,
      at: 6,
    }
    const end = satellitePose(frame, fusionTiming, satellite, outcome.at + fusionTiming.fizzle, outcome, pose())
    expect(end.scale).toBe(1)
    expect(end.position.distanceTo(start.position)).toBeLessThan(1e-9)
    expect(end.quaternion.angleTo(start.quaternion)).toBeLessThan(1e-6)
  })
})
describe('intro', () => {
  const facing = new Quaternion
  facing.setFromAxisAngle(new Vector3(0, 1, 0), work.rotation)
  const satellites: Array<SatelliteOrbit> = [{
    index: 0,
    phase: -Math.PI / 2 - 0.7,
    scale: 0.5,
    start: {
      position: new Vector3(...work.position),
      quaternion: facing,
    },
    home: {
      position: new Vector3(...work.position),
      quaternion: facing,
    },
  }, {
    index: 1,
    phase: Math.PI / 2 - 0.7,
    scale: 0.7,
    start: {
      position: new Vector3(work.position[0] + 0.6, work.position[1] - 0.3, work.position[2] + 0.8),
      quaternion: new Quaternion,
    },
    tumble: new Vector3(0.6, 0.8, 0),
  }]
  const end = fusionTiming.intro
  const just = end - 1e-4
  test('starts from where everything was seized and hands it over to the orbit where the loop picks it up', () => {
    for (const satellite of satellites) {
      const first = satellitePose(frame, fusionTiming, satellite, 0, undefined, pose())
      expect(first.position.distanceTo(satellite.start.position)).toBeLessThan(1e-6)
      expect(first.quaternion.angleTo(satellite.start.quaternion)).toBeLessThan(1e-6)
      expect(first.scale).toBeCloseTo(1, 6)
      const before = satellitePose(frame, fusionTiming, satellite, just, undefined, pose())
      const after = satellitePose(frame, fusionTiming, satellite, end, undefined, pose())
      expect(before.position.distanceTo(after.position)).toBeLessThan(0.01)
      expect(before.quaternion.angleTo(after.quaternion)).toBeLessThan(0.01)
      expect(before.scale).toBeCloseTo(after.scale, 2)
    }
  })
  test('keeps everything above the floor, clear of the wall while it whirls and moving smoothly', () => {
    const started = introSeconds(ignition, fusionTiming)
    for (const satellite of satellites) {
      let last: Vector3 | undefined
      for (let elapsed = 0; elapsed < end + 0.5; elapsed += 1 / 120) {
        const {position, scale} = satellitePose(frame, fusionTiming, satellite, elapsed, undefined, pose())
        expect(Number.isFinite(position.x + position.y + position.z + scale)).toBe(true)
        expect(position.y).toBeGreaterThan(0.3)
        if (elapsed >= started) {
          expect(wallSide(position)).toBeGreaterThan(0.1)
        }
        // The coast reaches 37 m/s just after release, the 50 cm kick 44 m/s just after landing.
        if (last) {
          const coasting = elapsed >= introSeconds(release, fusionTiming) && elapsed < end
          const kicking = elapsed >= end && elapsed < end + 0.1
          const limit = coasting ? 38 : (kicking ? 45 : 36)
          expect(position.distanceTo(last)).toBeLessThan(limit / 120)
        }
        last = position.clone()
      }
    }
  })
  test('shows each image once, then settles into the brewing portal', () => {
    const shown = new Map<number, number>
    for (let elapsed = 0; elapsed < end; elapsed += 0.01) {
      const {image} = portalEnvelope(elapsed, undefined, undefined, fusionTiming, pair)
      if (!(image && 'index' in image && image.clarity > 0.9)) {
        continue
      }
      expect(image.turn).toBe(image.index)
      shown.set(image.index, (shown.get(image.index) ?? 0) + 1)
    }
    expect(shown.keys().toArray().toSorted((a, b) => a - b)).toEqual([0, 1])
    const last = portalEnvelope(just, undefined, undefined, fusionTiming, pair)
    const brewed = brewing(end, fusionTiming, 2)
    for (const key of ['size', 'energy', 'lens', 'spin'] as const) {
      expect(Math.abs(last[key] - brewed[key])).toBeLessThan(0.05)
    }
    expect(portalEnvelope(0, undefined, undefined, fusionTiming, pair).size).toBeLessThan(0.1)
  })
  /** how far the work’s tether bows `t` seconds into the choreography */
  const bow = (t: number) => introTether(0, introSeconds(t, fusionTiming), fusionTiming)!.bow
  test('whirls both extra laps on tethers from the last beat on, at full speed by the release', () => {
    const {landing} = rhythm
    const off = setsOff(rhythm)
    expect(whirled(off, rhythm)).toBe(0)
    expect(whirling(off, rhythm)).toBe(0)
    expect(whirling(release, rhythm)).toBeCloseTo(1, 9)
    expect(whirled(landing, rhythm)).toBeCloseTo(laps * Math.PI * 2, 9)
    expect(whirled(landing + 1, rhythm)).toBeCloseTo(laps * Math.PI * 2, 9)
    let angle = 0
    for (let t = ignition; t < landing + 0.5; t += 0.005) {
      expect(whirled(t, rhythm)).toBeGreaterThan(angle - 1e-9)
      angle = whirled(t, rhythm)
    }
    // The angle and the speed tell the same whirl.
    const rate = (t: number) => (whirled(t + 1e-5, rhythm) - whirled(t - 1e-5, rhythm)) / 2e-5
    for (let t = off + 0.01; t < release - 0.01; t += 0.01) {
      expect(rate(t) / rate(release - 1e-4)).toBeCloseTo(whirling(t, rhythm), 2)
    }
    // It whirls them slowly at first and gathers speed toward the release.
    const halfway = (ignition + release) / 2
    expect(whirling(halfway, rhythm)).toBeLessThan(0.35)
    expect(whirled(halfway, rhythm)).toBeLessThan(whirled(release, rhythm) / 5)
    expect(introOrbitRate(introSeconds(release, fusionTiming), fusionTiming)).toBeGreaterThan(feel.orbitSpeed * 4)
    expect(Math.abs(introOrbitRate(just, fusionTiming) - feel.orbitSpeed)).toBeLessThan(0.3)
  })
  test('the tethers hold on without a gap until the landing beat snaps them', () => {
    for (const index of [0, 1]) {
      const lashed = introSeconds(grab(index, rhythm), fusionTiming)
      expect(introTether(index, lashed - 1e-3, fusionTiming)).toBeUndefined()
      for (let elapsed = lashed + 0.08; elapsed < end; elapsed += 0.005) {
        const {glow, reach, width} = introTether(index, elapsed, fusionTiming)!
        expect(reach).toBeCloseTo(1, 9)
        expect(glow).toBeGreaterThan(0.9)
        expect(width).toBeGreaterThan(0.5)
      }
      expect(introTether(index, end, fusionTiming)).toBeUndefined()
      // It thrums as it is drawn tight, but rests right as it snaps.
      expect(Math.abs(introTether(index, just, fusionTiming)!.wave)).toBeLessThan(0.002)
    }
  })
  test('the tethers bow and the portal turns before the ingredients give way, hang straight and bow again', () => {
    const off = setsOff(rhythm)
    const middle = new Vector3(...frame.center)
    for (const satellite of satellites) {
      const where = (t: number) => satellitePose(frame, fusionTiming, satellite, introSeconds(t, fusionTiming), undefined, pose()).position.sub(middle).normalize()
      // It hardly moved by then.
      expect(where(off).angleTo(where(ignition))).toBeLessThan(0.1)
    }
    // Once a tether has caught on, it bows before anything moves.
    expect(bow(off)).toBeGreaterThan(0.08)
    const straight = ignition + feel.straightAfter
    const first = Math.max(...Array.from({length: 40}, (_, i) => bow(ignition + 0.12 + (straight - ignition - 0.12) * i / 40)))
    expect(first).toBeCloseTo(feel.firstBow, 1)
    expect(Math.abs(bow(straight))).toBeLessThan(first / 4)
    expect(bow(release)).toBeGreaterThan(feel.lastBow * 0.9)
    const [resting, straining] = [ignition - 0.02, ignition + 0.28].map(seconds => portalEnvelope(introSeconds(seconds, fusionTiming), undefined, undefined, fusionTiming, pair).spin)
    expect(straining).toBeGreaterThan(resting + 3)
  })
  test('the tethers speed the ingredients up only while they are bowed, and as far in all however long the first bow lasts', () => {
    for (let at = 0; at < gathering; at += 0.01) {
      const gained = speedAt(at + 1e-4) - speedAt(at)
      expect(gained).toBeGreaterThanOrEqual(0)
      if (bowAt(at) < 0.01) {
        expect(gained).toBeLessThan(1e-5)
      }
    }
    expect(speedAt(feel.straightAfter)).toBeGreaterThan(0.25)
    const {straightAfter: own} = feel
    for (const after of [0.45, 0.6, 0.72, 0.9]) {
      feel.straightAfter = after
      expect(turnedAt(gathering)).toBeCloseTo(turnedInAll, 9)
    }
    feel.straightAfter = own
  })
  test('the landing still carries the ingredients along the wall after the extra lap', () => {
    const center = new Vector3(...frame.center)
    const normal = new Vector3(...frame.normal)
    const along = (point: Vector3) => {
      const offset = point.clone().sub(center)
      return offset.addScaledVector(normal, -offset.dot(normal)).length()
    }
    for (const satellite of satellites) {
      // still well out a pulse later, as the images start taking their turns, and back in the orbit two pulses after the landing, as the first image’s turn ends
      const drifting = satellitePose(frame, fusionTiming, satellite, end + fusionPulse, undefined, pose()).position
      expect(along(drifting)).toBeGreaterThan(along(orbitPoint(frame, orbitAngle(satellite.phase, end + fusionPulse), 1, new Vector3)) * 1.25)
      for (const elapsed of [end + 2 * fusionPulse, end + 3 * fusionPulse]) {
        expect(satellitePose(frame, fusionTiming, satellite, elapsed, undefined, pose()).position.distanceTo(orbitPoint(frame, orbitAngle(satellite.phase, elapsed), 1, new Vector3))).toBeLessThan(1e-9)
      }
    }
  })
  test('the landing still sends out a blaze and a burst of sparks', () => {
    const landing = portalEnvelope(end, undefined, undefined, fusionTiming, pair)
    expect(landing.flash).toBeGreaterThan(1)
    expect(landing.burst).toBe(0)
    expect(landing.burstStrength).toBeGreaterThan(1)
    expect(portalEnvelope(end + 2, undefined, undefined, fusionTiming, pair).flash).toBeLessThan(0.01)
  })
})
/** a party effect that goes on for 0.2 s after it burst out, which no test shows */
class LingeringEffect extends PartyEffect {
  readonly duration = 0.2
  readonly id = 'lingering'
  readonly title = 'Lingering'

  createSprites(): never {
    throw new Error('It has nothing to show.')
  }

  extent() {
    return []
  }

  sound() {}
}
/** Resolves after `seconds` of real time. */
const wait = (seconds: number) => new Promise(resolve => setTimeout(resolve, seconds * 1000))
const spec = () => ({
  work,
  partner: {
    kind: 'item' as const,
    id: 'prop',
  },
  looks: [{source: 'work.jxl'}],
  latches: ['charge', 'charge'] as const,
  effects: [],
})
describe('fusion', () => {
  test('the latches set the intro’s rhythm, even if some ingredients have no image or their images come later', () => {
    for (const ingredients of [2, 3, 4]) {
      const fusion = new Fusion({
        ...spec(),
        latches: Array.from({length: ingredients}, () => 'charge' as const),
      }, {frame})
      expect(fusion.timing).toEqual(fusionTimingFor(ingredients))
      fusion.addImage('late.jxl')
      expect(fusion.timing.rhythm.turns).toHaveLength(ingredients)
      fusion.abort()
    }
  })
  test('the result flips out of the portal’s middle facing the room, thrown up and out into it with a forward flip as the feel launches it', () => {
    const fusion = new Fusion(spec(), {frame})
    const {launchFlip, launchOut, launchTwist, launchUp} = feel
    const {normal, tangent} = frame
    try {
      expect(fusion.launch()).toEqual({
        position: frame.center,
        rotation: work.rotation,
        velocity: [normal[0] * 2, 7, normal[2] * 2],
        spin: [tangent[0] * 10.3, 0.4, tangent[2] * 10.3],
      })
      Object.assign(feel, {
        launchUp: 6,
        launchOut: 1.2,
        launchFlip: -4,
        launchTwist: 0,
      })
      expect(fusion.launch()).toMatchObject({
        velocity: [normal[0] * 1.2, 6, normal[2] * 1.2],
        spin: [tangent[0] * -4, 0, tangent[2] * -4],
      })
    } finally {
      Object.assign(feel, {
        launchFlip,
        launchOut,
        launchTwist,
        launchUp,
      })
      fusion.abort()
    }
  })
  const timing = {
    rhythm,
    intro: 0.08,
    lull: 0.04,
    image: 0.02,
    imageLead: 0,
    imageFadeout: 0.0048,
    imageGap: 0,
    minimum: 0.3,
    climax: 0.04,
    delivery: 0.01,
    vanish: 0.02,
    fizzle: 0.04,
  }
  test('a result waits for the minimum, holds its image ready and lets go of it once the portal closes', async () => {
    let released = 0
    let closed = 0
    const fusion = new Fusion(spec(), {
      frame,
      timing,
      hold: () => ({
        ready: Promise.resolve(),
        release: () => released++,
      }),
      onClose: () => closed++,
    })
    await fusion.succeed(new Blob(['result']))
    expect(fusion.elapsed()).toBeGreaterThanOrEqual(timing.minimum + timing.climax)
    fusion.emerge()
    fusion.finish()
    expect(fusion.closed).toBe(false)
    await new Promise(resolve => setTimeout(resolve, (vanished(timing) + 0.1) * 1000))
    expect(fusion.closed).toBe(true)
    expect(closed).toBe(1)
    expect(released).toBe(1)
  })
  test('the result reserves its exact frame as it comes in, for the portal to draw ahead, and gives it back even when aborted', async () => {
    const size = {
      width: 1.07,
      height: 0.83,
    }
    const geometry = new BufferGeometry
    let released = 0
    const fusion = new Fusion(spec(), {
      frame,
      timing: {
        ...timing,
        minimum: 0,
        climax: 10,
      },
      rehearsed: true,
      reserveFrame: (kind, dimensions) => {
        expect(kind).toBe('glacier')
        expect(dimensions).toEqual(size)
        return {
          geometry,
          release: () => released++,
        }
      },
    })
    fusion.resultFrame = 'glacier'
    const showing = fusion.succeed('square.jxl', size)
    // Right away, long before its climax, which waits for the portal to have drawn it.
    expect(fusion.resultMoulding).toBe(geometry)
    expect(fusion.outcome).toBeUndefined()
    expect(released).toBe(0)
    fusion.abort()
    await showing
    fusion.finish()
    expect(released).toBe(1)
    expect(fusion.resultMoulding).toBeUndefined()
  })
  test('a result its portal draws ahead brews on past the minimum until the portal drew it, and its climax begins then', async () => {
    const maps = {ghost: new Blob(['ghosts'])}
    const image = new Blob(['result'])
    const fusion = new Fusion(spec(), {
      frame,
      timing,
      rehearsed: true,
    })
    const showing = fusion.succeed(image, {
      width: 0.9,
      height: 1.4,
      maps,
    })
    expect(fusion.result).toEqual({
      source: image,
      width: 0.9,
      height: 1.4,
      maps,
    })
    await wait(timing.minimum + 0.05)
    // Still brewing, so the player can still break it off.
    expect(fusion.outcome).toBeUndefined()
    const drawnAt = fusion.elapsed()
    fusion.rehearsed()
    await showing
    expect(fusion.outcome?.kind).toBe('success')
    expect(fusion.outcome!.at).toBeGreaterThanOrEqual(drawnAt)
    expect(fusion.resultAt).toBeLessThan(0.05)
    expect(fusion.elapsed()).toBeGreaterThanOrEqual(fusion.outcome!.at + timing.climax)
    fusion.abort()
  })
  test('a result whose portal never draws it shows anyway once it waited as long as its patience by the fusion’s clock', async () => {
    const started = performance.now()
    let ahead = 0
    using now = spyOn(worldClock, 'now').mockImplementation(() => performance.now() - started + ahead)
    const fusion = new Fusion(spec(), {
      frame,
      timing,
      rehearsed: true,
    })
    const showing = fusion.succeed(new Blob(['result']))
    await wait(0.05)
    expect(fusion.outcome).toBeUndefined()
    ahead = resultPatience * 1000
    await showing
    expect(fusion.outcome?.kind).toBe('success')
    expect(fusion.outcome!.at).toBeGreaterThanOrEqual(resultPatience)
    expect(now).toHaveBeenCalled()
    fusion.abort()
  })
  test('an effect that goes on longer than the portal takes to deliver the result and vanish keeps it open until it is over', async () => {
    const own = feel.effectStart
    try {
      // bursting out with the result
      feel.effectStart = 0
      const plain = new Fusion(spec(), {
        frame,
        timing,
      })
      expect(plain.outro).toBe(vanished(timing))
      plain.abort()
      const fusion = new Fusion({
        ...spec(),
        effects: [new LingeringEffect],
      }, {
        frame,
        timing,
      })
      expect(fusion.outro).toBe(0.2)
      await fusion.succeed(new Blob(['result']))
      fusion.emerge()
      await new Promise(resolve => setTimeout(resolve, (vanished(timing) + 0.05) * 1000))
      expect(fusion.closed).toBe(false)
      await new Promise(resolve => setTimeout(resolve, 0.2 * 1000))
      expect(fusion.closed).toBe(true)
    } finally {
      feel.effectStart = own
    }
  })
  test('the vanish’s shockwave lives as many seconds as its life has it, whichever ring draws it, and keeps the portal open until it has faded out, unless it sends out none', () => {
    const kept = structuredClone(feel.rings.vanish)
    const slingshot = portalRings.find(ring => ring.id === 'slingshot')!
    try {
      for (const ring of [shockwave, slingshot]) {
        drawing({vanish: ring}, () => {
          feel.rings.vanish = {
            ...kept,
            strength: 1,
            life: 2.5,
          }
          expect(ringLasting('vanish')).toBeCloseTo(2.5, 12)
          expect(vanishRingOver(timing)).toBeCloseTo(timing.delivery + 2.5, 12)
          const fusion = new Fusion(spec(), {
            frame,
            timing,
          })
          expect(fusion.outro).toBeCloseTo(timing.delivery + 2.5, 12)
          // shorter than the portal takes to vanish, or as faint as nothing
          feel.rings.vanish.life = 0.005
          expect(fusion.outro).toBe(vanished(timing))
          feel.rings.vanish.life = 2.5
          feel.rings.vanish.strength = 0
          expect(vanishRingOver(timing)).toBe(0)
          expect(fusion.outro).toBe(vanished(timing))
          fusion.abort()
        })
      }
      drawing({vanish: noneRing}, () => {
        feel.rings.vanish = {
          ...kept,
          strength: 1,
          life: 2.5,
        }
        expect(vanishRingOver(timing)).toBe(0)
      })
    } finally {
      feel.rings.vanish = kept
    }
  })
  test('the party effects burst out when the feel has them, after the result flipped out or before it, through the climax, though no sooner than the climax begins, and only once the fusion succeeds', async () => {
    const own = feel.effectStart
    try {
      const failing = new Fusion({
        ...spec(),
        effects: [new LingeringEffect],
      }, {
        frame,
        timing,
      })
      expect(failing.effectsAt()).toBeUndefined()
      const failed = failing.fail()
      expect(failing.effectsAt()).toBeUndefined()
      await failed
      const fusion = new Fusion({
        ...spec(),
        effects: [new LingeringEffect],
      }, {
        frame,
        timing,
      })
      await fusion.succeed(new Blob(['result']))
      const {at} = fusion.outcome!
      // Until the director commits the result, the climax foresees it flipping out.
      for (const start of [0, 0.03, -0.01]) {
        feel.effectStart = start
        expect(fusion.effectDelay).toBe(start)
        expect(fusion.effectsAt()).toBeCloseTo(at + timing.climax + start, 12)
        expect(fusion.outro).toBeCloseTo(Math.max(vanished(timing), start + 0.2), 12)
      }
      // The portal only knows that the fusion succeeds once the climax begins.
      feel.effectStart = -1
      expect(fusion.effectDelay).toBe(-timing.climax)
      expect(fusion.effectsAt()).toBeCloseTo(at, 12)
      expect(fusion.outro).toBeCloseTo(0.2 - timing.climax, 12)
      feel.effectStart = 0.05
      fusion.emerge()
      expect(fusion.effectsAt()).toBeCloseTo(fusion.emergedAt! + 0.05, 12)
      fusion.abort()
    } finally {
      feel.effectStart = own
    }
  })
  test('a portal waiting to close goes by its outro as the feel has it meanwhile, staying open for an effect the fusion editor has burst out later and closing sooner for one it has burst out sooner', async () => {
    const own = feel.effectStart
    try {
      feel.effectStart = 0
      const later = new Fusion({
        ...spec(),
        effects: [new LingeringEffect],
      }, {
        frame,
        timing,
      })
      await later.succeed(new Blob(['result']))
      later.emerge()
      feel.effectStart = 0.15
      await wait(0.27)
      expect(later.closed).toBe(false)
      await wait(0.17)
      expect(later.closed).toBe(true)
      feel.effectStart = 0.2
      const sooner = new Fusion({
        ...spec(),
        effects: [new LingeringEffect],
      }, {
        frame,
        timing,
      })
      await sooner.succeed(new Blob(['result']))
      sooner.emerge()
      await wait(0.25)
      expect(sooner.closed).toBe(false)
      feel.effectStart = 0
      await wait(0.2)
      expect(sooner.closed).toBe(true)
    } finally {
      feel.effectStart = own
    }
  })
  test('its timeline stands still while the world is frozen and goes on from where it stood, however long the image model took meanwhile', async () => {
    const fusion = new Fusion(spec(), {
      frame,
      timing,
    })
    await new Promise(resolve => setTimeout(resolve, 40))
    const resume = worldClock.freeze()
    try {
      const held = fusion.elapsed()
      expect(held).toBeLessThan(timing.minimum)
      let shown = false
      // The result comes in during the pause, but its climax waits for the timeline.
      const succeeding = fusion.succeed(new Blob(['result'])).then(() => {
        shown = true
      })
      await new Promise(resolve => setTimeout(resolve, (timing.minimum + timing.climax) * 1000 + 150))
      expect(fusion.elapsed()).toBe(held)
      expect(shown).toBe(false)
      resume()
      expect(fusion.elapsed()).toBeCloseTo(held, 2)
      await succeeding
      expect(fusion.elapsed()).toBeGreaterThanOrEqual(timing.minimum + timing.climax)
      expect(fusion.elapsed()).toBeLessThan(timing.minimum + timing.climax + 0.25)
    } finally {
      resume()
      fusion.abort()
    }
  })
  test('aborting ends a fusion at once, and only once', async () => {
    let closed = 0
    const fusion = new Fusion(spec(), {
      frame,
      timing,
      onClose: () => closed++,
    })
    const failing = fusion.fail()
    fusion.abort()
    await failing
    fusion.finish()
    expect(fusion.closed).toBe(true)
    expect(closed).toBe(1)
    expect(fusion.elapsed()).toBeLessThan(timing.minimum)
    fusion.addImage('late.jxl')
    expect(fusion.spec.looks).toEqual([{source: 'work.jxl'}])
  })
  test('a failure waits for the intro, but not for the minimum', async () => {
    const fusion = new Fusion(spec(), {
      frame,
      timing,
    })
    await fusion.fail()
    expect(fusion.outcome).toEqual({
      kind: 'failure',
      at: timing.intro,
    })
    expect(fusion.closed).toBe(true)
    expect(fusion.elapsed()).toBeGreaterThanOrEqual(timing.intro + timing.fizzle)
    expect(fusion.elapsed()).toBeLessThan(timing.minimum + timing.fizzle)
  })
  test('breaking it off aborts its signal at once and fails it as the next turn of the images begins, which fail() then waits for', async () => {
    const fusion = new Fusion(spec(), {
      frame,
      timing,
    })
    const first = firstTurn(timing)
    await new Promise(resolve => setTimeout(resolve, (first + timing.image * 1.4) * 1000))
    expect(fusion.cancel()).toBe(true)
    expect(fusion.signal.aborted).toBe(true)
    expect(fusion.canceledAt).toBeGreaterThan(first + timing.image)
    expect(fusion.outcome?.kind).toBe('failure')
    expect(fusion.outcome!.at).toBeCloseTo(first + timing.image * Math.ceil((fusion.canceledAt! - first) / timing.image), 9)
    expect(fusion.outcome!.at).toBeLessThan(timing.minimum)
    expect(fusion.cancel()).toBe(false)
    await fusion.fail()
    expect(fusion.closed).toBe(true)
    expect(fusion.elapsed()).toBeGreaterThanOrEqual(fusion.outcome!.at + timing.fizzle)
  })
  test('it can’t be broken off while its singularity sucks everything in, like by the player who dunked what they threw in, only once it bursts', async () => {
    // A longer intro than the others’ keeps a late timer from sleeping past the burst.
    const slow = {
      ...timing,
      intro: 0.3,
      minimum: 0.5,
    }
    const fusion = new Fusion(spec(), {
      frame,
      timing: slow,
    })
    const burst = introSeconds(implosion, slow)
    expect(fusion.cancel()).toBe(false)
    await new Promise(resolve => setTimeout(resolve, burst / 4 * 1000))
    expect(fusion.elapsed()).toBeLessThan(burst)
    expect(fusion.cancel()).toBe(false)
    expect(fusion.canceledAt).toBeUndefined()
    expect(fusion.signal.aborted).toBe(false)
    expect(fusion.outcome).toBeUndefined()
    await new Promise(resolve => setTimeout(resolve, (burst - fusion.elapsed() + 0.01) * 1000))
    expect(fusion.cancel()).toBe(true)
    expect(fusion.canceledAt).toBeGreaterThanOrEqual(burst)
    expect(fusion.signal.aborted).toBe(true)
    expect(fusion.outcome).toEqual({
      kind: 'failure',
      at: slow.intro,
    })
    await fusion.fail()
    expect(fusion.closed).toBe(true)
  })
  test('a result that came in early can still be broken off until its climax begins, which drops it for the fizzle', async () => {
    const fusion = new Fusion(spec(), {
      frame,
      timing,
    })
    const job = fusion.succeed(new Blob(['result']))
    expect(fusion.outcome).toEqual({
      kind: 'success',
      at: timing.minimum,
    })
    await new Promise(resolve => setTimeout(resolve, (introSeconds(implosion, timing) + 0.01) * 1000))
    expect(fusion.cancel()).toBe(true)
    expect(fusion.signal.aborted).toBe(true)
    expect(fusion.outcome?.kind).toBe('failure')
    await job
    expect(fusion.closed).toBe(true)
    expect(fusion.emergedAt).toBeUndefined()
  })
  test('once its climax has begun, it can no longer be broken off', async () => {
    const fusion = new Fusion(spec(), {
      frame,
      timing,
    })
    const job = fusion.succeed(new Blob(['result']))
    await new Promise(resolve => setTimeout(resolve, (timing.minimum + 0.01) * 1000))
    expect(fusion.cancel()).toBe(false)
    expect(fusion.signal.aborted).toBe(false)
    await job
    expect(fusion.outcome?.kind).toBe('success')
    fusion.abort()
  })
})
describe('breaking off', () => {
  test('waits for the end of the intro, not at all during the lull, then for the next turn of the images', () => {
    const {intro, image} = fusionTiming
    const first = firstTurn()
    expect(nextTurn(0.5)).toBe(intro)
    expect(nextTurn(intro)).toBe(intro)
    expect(nextTurn(intro + 0.1)).toBe(intro + 0.1)
    expect(nextTurn(first)).toBe(first)
    expect(nextTurn(first + 0.1)).toBeCloseTo(first + image, 9)
    expect(nextTurn(first + image * 2.5)).toBeCloseTo(first + image * 3, 9)
  })
  test('makes the portal recoil at once with a blaze, a shockwave and sparks, then flicker on charred until it fizzles', () => {
    const elapsed = firstTurn() + fusionTiming.image / 2
    const failure = {
      kind: 'failure' as const,
      at: nextTurn(elapsed),
    }
    const calm = portalEnvelope(elapsed, failure, undefined, fusionTiming, pair)
    const recoil = portalEnvelope(elapsed, failure, undefined, fusionTiming, pair, elapsed)
    expect(recoil.flash).toBeGreaterThan(1)
    expect(recoil.burst).toBe(0)
    // Its shockwave leaves the rim a moment after the jolt, once the one in flight has died away.
    expect(recoil.pulse).toBeCloseTo(calm.pulse, 9)
    const sent = portalEnvelope(elapsed + handover + 0.01, failure, undefined, fusionTiming, pair, elapsed)
    expect(sent.pulse).toBeCloseTo(0.01, 9)
    expect(sent.pulseStrength).toBeGreaterThan(1.5)
    expect(recoil.embers).toBeGreaterThan(0.5)
    expect(recoil.light).toBeGreaterThan(calm.light + 50)
    const charred = portalEnvelope(elapsed + 0.55, failure, undefined, fusionTiming, pair, elapsed)
    expect(elapsed + 0.55).toBeLessThan(failure.at)
    expect(charred.flash).toBeLessThan(0.01)
    expect(charred.embers).toBeGreaterThan(0)
    expect(charred.embers).toBeLessThan(recoil.embers)
    // Before it was broken off, nothing changes.
    expect(portalEnvelope(elapsed - 0.1, failure, undefined, fusionTiming, pair, elapsed)).toEqual(portalEnvelope(elapsed - 0.1, failure, undefined, fusionTiming, pair))
    expect(portalEnvelope(failure.at + fusionTiming.fizzle, failure, undefined, fusionTiming, pair, elapsed).size).toBe(0)
  })
  test('a body reaches into the portal when its capsule comes within the disc', () => {
    const [x, y, z] = frame.center
    const body = (center: [number, number, number], height = 1.7) => touchesPortal(frame, {
      center,
      height,
      radius: 0.3,
    })
    // Standing right under a portal at its highest, the head just reaches it; jumping, the body does from the side too.
    expect(body([x, 0.85, z])).toBe(true)
    expect(body([x, y - 1, z])).toBe(true)
    expect(body([x + portalRadius + 0.28, y, z])).toBe(true)
    expect(body([x + portalRadius + 0.33, y, z])).toBe(false)
    expect(body([x, y - 1.6, z])).toBe(false)
    expect(body([x, y - 1, z + 1])).toBe(false)
  })
  test('throws the body back the way it jumped in, as fast as it came within bounds, with a hop', () => {
    const [x, y, z] = frame.center
    const rebound = (center: [number, number, number], velocity: [number, number, number]) => portalRebound(frame, {
      center,
      velocity,
    })
    // A walking jump straight at it from the room comes back faster than it went in.
    const walked = rebound([x + 0.6, y - 0.4, z], [-3, 2, 0])
    expect(walked[0]).toBeCloseTo(5)
    expect(walked[1]).toBe(3)
    expect(walked[2]).toBeCloseTo(0)
    // A sprinting jump that grazes it diagonally goes back nearly the way it came, at no more than 8 m/s.
    const sprinted = rebound([x + 0.3, y - 0.5, z - 0.5], [-6.4, 1, 6.4])
    expect(Math.hypot(sprinted[0], sprinted[2])).toBeCloseTo(8)
    expect((sprinted[0] - sprinted[2]) * Math.SQRT1_2 / 8).toBeGreaterThan(Math.cos(Math.PI / 18))
    // Rising straight into it, the body is thrown out away from its middle, or into the room right under it.
    const beside = rebound([x, y - 1, z + 0.3], [0, 5.4, 0])
    expect(beside[0]).toBeCloseTo(0)
    expect(beside[2]).toBeCloseTo(5)
    const under = rebound([x, y - 1, z], [0, 5.4, 0])
    expect(under[0]).toBeCloseTo(frame.normal[0] * 5)
    expect(under[2]).toBeCloseTo(frame.normal[2] * 5)
  })
})
