import type {FusionOutcome} from '../../src/lib/gallery/fusion/Fusion.ts'
import type {SatelliteOrbit, SatellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import type {MomentRings} from '../../src/lib/gallery/fusion/portalRings.ts'

import {describe, expect, test} from 'bun:test'

import {Quaternion, Vector3} from 'three/webgpu'

import {beatReach, turnWarp, twistAt, whippedAt} from '../../src/lib/gallery/fusion/beat.ts'
import {brewing, handedOver, portalEnvelope, vanishing} from '../../src/lib/gallery/fusion/envelope.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import Fusion from '../../src/lib/gallery/fusion/Fusion.ts'
import {choreographed, emberRhythm, grab, ignition, implosion, introSeconds, introTether, introTrail, laps, pulse, release, tornOpen, whirl, whirled, whirling} from '../../src/lib/gallery/fusion/intro.ts'
import {introOrbitRate, orbitAngle, orbitPoint, satellitePose} from '../../src/lib/gallery/fusion/orbit.ts'
import {portalFrame, portalRadius, portalRebound, satelliteSize, touchesPortal} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {momentRings} from '../../src/lib/gallery/fusion/portalRings.ts'
import {firstTurn, fusionPulse, fusionTiming, imageAt, introTurns, minimumTurns, nextTurn, surfacingShare, turnAt, turnFrom, turnStart} from '../../src/lib/gallery/fusion/timing.ts'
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
const pair = {
  images: 2,
  ingredients: 2,
}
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
  test('the singularity’s shockwave as it has torn open is the emergence’s, the burst’s the inhalation’s, each ingredient’s beat introduces it with one of the introduction’s, the ignition’s catches them and the result’s is the climax’s', () => drawing(everyMoment, () => {
    const {beats} = emberRhythm(pair.ingredients)
    const at = (seconds: number, outcome?: FusionOutcome, emergedAt?: number) => portalEnvelope(introSeconds(seconds, fusionTiming), outcome, emergedAt, fusionTiming, pair)
    expect(at(tornOpen - 0.01).pulseMoment).toBeUndefined()
    expect(at(tornOpen - 0.01).pulseStrength).toBe(0)
    // Each ages in seconds, however long the intro is stretched.
    for (const seconds of [tornOpen + 0.1, implosion - 0.1]) {
      expect(at(seconds).pulse).toBeCloseTo(introSeconds(seconds - tornOpen, fusionTiming), 9)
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
  test('every shockwave runs out of the disc as it was the moment it left the rim, however the disc swells, shrinks or vanishes after, a beat’s as its kick threw it out, and the vanish’s out of the disc’s full size', () => drawing(everyMoment, () => {
    const {climax, fizzle, intro, minimum} = fusionTiming
    const {beats} = emberRhythm(pair.ingredients)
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
    // The emergence’s leaves the singularity as it has torn open, which grows on as it feeds.
    const torn = introSeconds(tornOpen, fusionTiming)
    expect(at(torn + 0.3).pulseMoment).toBe('emergence')
    expect(at(torn + 0.3).pulseSize).toBeCloseTo(at(torn).size, 4)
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
    // The climax’s runs on while the disc collapses.
    const collapsing = at(emergedAt + 0.6)
    expect(collapsing.pulseMoment).toBe('climax')
    expect(collapsing.size).toBeLessThan(0.1)
    expect(collapsing.pulseSize).toBeCloseTo(at(emergedAt).size, 4)
    expect(at(emergedAt + vanishing + 0.1).pulseSize).toBe(1)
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
    const single = {
      images: 1,
      ingredients: 2,
    }
    const size = (cast: typeof pair) => portalEnvelope(minimum + climax / 2, success, undefined, fusionTiming, cast).size
    expect(size(pair) / size(single)).toBeCloseTo(1.4, 9)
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
      // counted from the first turn, in pulses from the strike, added up turn by turn, and typed, like 12 s for the sixth
      const ways = [turnStart(turn), (firstTurn() / fusionPulse + turn) * fusionPulse, added, ...turn === 5 ? [12] : []]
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
  test('the portal vanishing after the result sends out the vanish’s shockwave, which runs out in the disc’s full size and dies away with its light', () => drawing({vanish: shockwave}, () => {
    const {afterglow, climax, minimum} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const at = (after: number) => portalEnvelope(emergedAt + after, success, emergedAt, fusionTiming, pair)
    expect(at(vanishing - 0.01).pulseMoment).toBe('climax')
    expect(at(vanishing - 0.01).size).toBeGreaterThan(0)
    expect(at(vanishing).size).toBe(0)
    const vanished = at(vanishing + 0.1)
    expect(vanished.pulse).toBeCloseTo(0.1, 9)
    expect(vanished.pulseMoment).toBe('vanish')
    expect(vanished.pulseSize).toBe(1)
    expect(vanished.beatPulse).toBe(0)
    expect(vanished.size).toBe(0)
    expect(at(vanishing).pulseStrength).toBeGreaterThan(1.3)
    let strength = at(vanishing).pulseStrength
    for (let after = vanishing + 0.05; after < afterglow; after += 0.05) {
      const {pulseStrength} = at(after)
      expect(pulseStrength).toBeLessThanOrEqual(strength)
      strength = pulseStrength
    }
    expect(at(afterglow).pulseStrength).toBe(0)
  }))
  test('the shadows of the portal’s light fall fully until the climax, fade out over the feel’s shadow fade as it draws the satellites in and stay gone once the result flipped out, while a fizzle and a recoil keep them', () => {
    const {afterglow, climax, fizzle, intro, minimum} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const shadow = (elapsed: number, outcome: FusionOutcome = success, canceledAt?: number) => portalEnvelope(elapsed, outcome, outcome.kind === 'success' && elapsed >= emergedAt ? emergedAt : undefined, fusionTiming, pair, canceledAt).shadow ?? 1
    for (const elapsed of [introSeconds(tornOpen + 0.1, fusionTiming), introSeconds(implosion + 0.1, fusionTiming), intro + 0.1, minimum - 0.1, minimum]) {
      expect(shadow(elapsed)).toBe(1)
    }
    const kept = feel.shadowFade
    try {
      for (const fading of [kept, 0.5, 1]) {
        feel.shadowFade = fading
        expect(shadow(minimum + fading / 2)).toBeCloseTo(0.5, 9)
        // It fades without a jolt as it starts or ends.
        expect(shadow(minimum + fading * 0.05)).toBeGreaterThan(0.98)
        expect(shadow(minimum + fading * 0.95)).toBeLessThan(0.02)
        expect(shadow(minimum + fading + 1e-6)).toBe(0)
      }
      // Gone, they stay gone while the portal collapses and vanishes.
      for (const elapsed of [emergedAt - 0.01, emergedAt + 0.1, emergedAt + vanishing + 0.1, emergedAt + afterglow]) {
        expect(shadow(elapsed)).toBe(0)
      }
      // Without a fade, they are gone as soon as the climax begins.
      feel.shadowFade = 0
      expect(shadow(minimum + 1e-6)).toBe(0)
    } finally {
      feel.shadowFade = kept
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
  test('each moment sends out its shockwave as fast, as big and as bright as the feel has it and as long-lived, and the beats’ ripple of bent space rides the brewing’s', () => drawing(everyMoment, () => {
    const {climax, intro, minimum} = fusionTiming
    const {beats} = emberRhythm(pair.ingredients)
    const success = {
      kind: 'success' as const,
      at: minimum,
    }
    const emergedAt = minimum + climax
    const at = (elapsed: number) => portalEnvelope(elapsed, success, elapsed >= emergedAt ? emergedAt : undefined, fusionTiming, pair)
    const moments = {
      emergence: introSeconds(tornOpen + 0.1, fusionTiming),
      inhalation: introSeconds(implosion + 0.1, fusionTiming),
      introduction: introSeconds(beats[0] + 0.1, fusionTiming),
      catch: introSeconds(ignition + 0.1, fusionTiming),
      landing: intro + 0.1,
      brewing: firstTurn() + 0.1,
      consumption: minimum + 0.1,
      climax: emergedAt + 0.2,
      vanish: emergedAt + vanishing + 0.1,
    }
    const warp = (elapsed: number) => turnWarp(elapsed, fusionTiming, success.at, portalRadius)!.front
    const beat = firstTurn() + 0.2
    const kept = structuredClone(feel.rings)
    try {
      // At ×1, every moment’s shockwave leaves the disc as it is, as fast as any other, and lives as long as its ring.
      for (const moment of ringMoments) {
        feel.rings[moment] = {
          ...kept[moment],
          speed: 1,
          scale: 1,
          life: 1,
        }
      }
      const own = Object.fromEntries(ringMoments.map(moment => [moment, at(moments[moment])]))
      for (const moment of ringMoments) {
        expect(own[moment].pulseMoment).toBe(moment)
        expect(own[moment].pulseLife).toBeUndefined()
        expect(own[moment].pulseScale).toBeUndefined()
        expect(own[moment].pulseSpeed).toBeUndefined()
      }
      expect(warp(beat)).toBeCloseTo(portalRadius * (1 + 0.2 * feel.shockwaveSpeed) / beatReach, 12)
      for (const [index, moment] of ringMoments.entries()) {
        feel.rings[moment] = {
          ...kept[moment],
          speed: 0.55 + index * 0.25,
          scale: 0.3 + index * 0.2,
          strength: 0.2 + index * 0.3,
          life: 0.4 + index * 0.35,
        }
      }
      for (const moment of ringMoments) {
        const {life, scale, speed, strength} = feel.rings[moment]
        const sent = at(moments[moment])
        expect(sent.pulseMoment).toBe(moment)
        expect(sent.pulse).toBe(own[moment].pulse)
        expect(sent.pulseLife).toBe(life)
        expect(sent.pulseScale).toBe(scale)
        expect(sent.pulseSpeed).toBe(speed)
        // The vanish’s dies away along with the portal’s light.
        expect(sent.pulseStrength).toBeCloseTo(own[moment].pulseStrength / kept[moment].strength * strength, 12)
        expect(sent.pulseSize).toBe(own[moment].pulseSize)
      }
      expect(at(moments.vanish).pulseSize).toBe(1)
      const {scale, speed} = feel.rings.brewing
      expect(warp(beat)).toBeCloseTo(portalRadius * scale * (1 + 0.2 * feel.shockwaveSpeed * speed) / beatReach, 12)
      // The recoil’s is none of the moments’.
      const canceledAt = intro + 0.3
      const recoil = portalEnvelope(canceledAt + handover + 0.1, {
        kind: 'failure',
        at: nextTurn(canceledAt),
      }, undefined, fusionTiming, pair, canceledAt)
      expect(recoil.pulseMoment).toBeUndefined()
      expect(recoil.pulseScale).toBeUndefined()
      expect(recoil.pulseSpeed).toBeUndefined()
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
    const {climax, image, lull, minimum} = fusionTiming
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
    const vanished = at(emergedAt + vanishing + 0.1)
    expect(vanished.pulseMoment).toBe('climax')
    expect(vanished.pulse).toBeCloseTo(vanishing + 0.1, 9)
    expect(vanished.pulseSize).toBeCloseTo(at(emergedAt).size, 4)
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
    const {beats} = emberRhythm(pair.ingredients)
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
    // the burst after the singularity has torn open, the ember’s next beat, and the next turn of the images only if it lives that long
    expect(over(introSeconds(tornOpen + 0.1, fusionTiming), 2)).toBeCloseTo(introSeconds(implosion - tornOpen, fusionTiming), 9)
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
    // It swells while an image shows.
    expect(portalEnvelope(firstTurn() + fusionTiming.image / 2, undefined, undefined, fusionTiming, pair).size).toBeGreaterThan(1.1)
    const success = {
      kind: 'success' as const,
      at: 5,
    }
    const climax = portalEnvelope(5 + fusionTiming.climax / 2, success, undefined, fusionTiming, pair)
    expect(climax.image).toMatchObject({result: true})
    const emergedAt = 5 + fusionTiming.climax
    expect(portalEnvelope(emergedAt, success, emergedAt, fusionTiming, pair).flash).toBeGreaterThan(0.8)
    expect(portalEnvelope(emergedAt + fusionTiming.afterglow, success, emergedAt, fusionTiming, pair).size).toBe(0)
    const failure = {
      kind: 'failure' as const,
      at: 4,
    }
    const fizzled = portalEnvelope(4 + fusionTiming.fizzle, failure, undefined, fusionTiming, pair)
    expect(fizzled.size).toBe(0)
    expect(fizzled.embers).toBe(1)
  })
  test('the portal’s light goes out smoothly by the time the portal closes, after its afterglow or its fizzle', () => {
    const {afterglow, climax, fizzle} = fusionTiming
    const success = {
      kind: 'success' as const,
      at: 5,
    }
    const emergedAt = 5 + climax
    const failure = {
      kind: 'failure' as const,
      at: 4,
    }
    const runs = [
      [emergedAt, emergedAt + afterglow, (elapsed: number) => portalEnvelope(elapsed, success, emergedAt, fusionTiming, pair).light],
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
    // The afterglow, which doesn’t flicker like the fizzle, dims frame by frame at 60 frames per second without a step.
    const [[from, end, light]] = runs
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
  test('every peak of the ceremony falls on the pulse: the burst, the ignition, the landing, every turn and the result flipping out', () => {
    const {climax, image, intro, lull, minimum} = fusionTiming
    expect(introSeconds(pulse, fusionTiming)).toBe(fusionPulse)
    expect([image, lull, climax]).toEqual([fusionPulse, fusionPulse, fusionPulse])
    const peaks = [introSeconds(implosion, fusionTiming), introSeconds(ignition, fusionTiming), intro, firstTurn(), minimum, minimum + climax]
    for (const [index, peak] of peaks.entries()) {
      expect(peak).toBeGreaterThan(index ? peaks[index - 1] : 0)
      expect(peak / fusionPulse).toBeCloseTo(Math.round(peak / fusionPulse), 9)
    }
  })
  test('for each number of ingredients, the ember’s beats divide the pulse between the burst and the ignition evenly', () => {
    for (const ingredients of [2, 3, 4]) {
      const {beats, dub, turns} = emberRhythm(ingredients)
      expect(beats).toHaveLength(ingredients + 1)
      expect(beats.at(-1)).toBe(ignition)
      const moments = [implosion, ...beats]
      for (const [index, beat] of beats.entries()) {
        expect(beat - moments[index]).toBeCloseTo(pulse / (ingredients + 1), 9)
      }
      // The second thump of a beat comes before the next beat.
      expect(dub).toBeLessThan(pulse / (ingredients + 1))
      expect(turns).toHaveLength(ingredients)
    }
    expect(emberRhythm(2).beats).toEqual([2, 2.5, 3])
    expect(emberRhythm(3).beats).toEqual([1.875, 2.25, 2.625, 3])
  })
  test('the intro shows the image of each ingredient once, on its beat', () => {
    for (const ingredients of [2, 3, 4]) {
      const shown: Array<number> = []
      for (let elapsed = 0; elapsed < fusionTiming.intro; elapsed += 0.005) {
        const {image} = portalEnvelope(elapsed, undefined, undefined, fusionTiming, {
          images: ingredients,
          ingredients,
        })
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
    beat: emberRhythm(2).beats[0],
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
    beat: emberRhythm(2).beats[0],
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
    beat: emberRhythm(2).beats[1],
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
    const setOff = introSeconds(ignition, fusionTiming)
    for (const satellite of satellites) {
      let last: Vector3 | undefined
      for (let elapsed = 0; elapsed < end + 0.5; elapsed += 1 / 120) {
        const {position, scale} = satellitePose(frame, fusionTiming, satellite, elapsed, undefined, pose())
        expect(Number.isFinite(position.x + position.y + position.z + scale)).toBe(true)
        expect(position.y).toBeGreaterThan(0.3)
        if (elapsed >= setOff) {
          expect(wallSide(position)).toBeGreaterThan(0.1)
        }
        // A yank may be quick and the whirl lets go at full speed, but nothing jumps faster than 36 m/s between frames.
        if (last) {
          expect(position.distanceTo(last)).toBeLessThan(0.3)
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
  test('whirls both extra laps on tethers from the last beat on, lets go of them at full speed and sets both circling freely', () => {
    expect(whirled(whirl)).toBe(0)
    expect(whirling(release)).toBeCloseTo(1, 9)
    expect(whirled(choreographed)).toBeCloseTo(laps * Math.PI * 2, 9)
    expect(whirled(choreographed + 1)).toBeCloseTo(laps * Math.PI * 2, 9)
    let angle = 0
    for (let t = whirl; t < choreographed + 0.5; t += 0.005) {
      expect(whirled(t)).toBeGreaterThanOrEqual(angle)
      angle = whirled(t)
    }
    // It whirls them slowly at first and gathers speed ever faster toward the release.
    const halfway = (whirl + release) / 2
    expect(whirling(halfway)).toBeLessThan(0.3)
    expect(whirled(halfway)).toBeLessThan(whirled(release) / 6)
    for (const index of [0, 1]) {
      expect(introTether(index, introSeconds(grab(index), fusionTiming) - 1e-3, fusionTiming)).toBeUndefined()
      expect(introTether(index, introSeconds(grab(index) + 0.1, fusionTiming), fusionTiming)?.reach).toBeCloseTo(1, 6)
      expect(introTether(index, introSeconds(release + 0.1, fusionTiming), fusionTiming)).toBeUndefined()
      expect(introTether(index, end + 3, fusionTiming)).toBeUndefined()
    }
    expect(introOrbitRate(introSeconds(release, fusionTiming), fusionTiming)).toBeGreaterThan(feel.orbitSpeed * 4)
    expect(Math.abs(introOrbitRate(just, fusionTiming) - feel.orbitSpeed)).toBeLessThan(0.3)
  })
  test('the ring of silk’s landing knocks everything far out along the wall, from where it slowly drifts back into its orbit', () => {
    const center = new Vector3(...frame.center)
    const normal = new Vector3(...frame.normal)
    const along = (point: Vector3) => {
      const offset = point.clone().sub(center)
      return offset.addScaledVector(normal, -offset.dot(normal)).length()
    }
    for (const satellite of satellites) {
      const knocked = satellitePose(frame, fusionTiming, satellite, end + 0.25, undefined, pose()).position
      const orbiting = orbitPoint(frame, orbitAngle(satellite.phase, end + 0.25), 1, new Vector3)
      expect(along(knocked)).toBeGreaterThan(along(orbiting) * 1.7)
      // never toward the wall or away from it
      expect(wallSide(knocked)).toBeCloseTo(wallSide(orbiting), 9)
      // still well out a pulse later, as the images start taking their turns, and back in the orbit two pulses after the landing, as the first image’s turn ends
      const drifting = satellitePose(frame, fusionTiming, satellite, end + fusionPulse, undefined, pose()).position
      expect(along(drifting)).toBeGreaterThan(along(orbitPoint(frame, orbitAngle(satellite.phase, end + fusionPulse), 1, new Vector3)) * 1.25)
      for (const elapsed of [end + 2 * fusionPulse, end + 3 * fusionPulse]) {
        expect(satellitePose(frame, fusionTiming, satellite, elapsed, undefined, pose()).position.distanceTo(orbitPoint(frame, orbitAngle(satellite.phase, elapsed), 1, new Vector3))).toBeLessThan(1e-9)
      }
    }
  })
  test('the ring of silk left behind falls into the portal and lands as the intro ends, with a blaze', () => {
    for (const index of [0, 1]) {
      expect(introTrail(index, introSeconds(whirl, fusionTiming) - 1e-3, fusionTiming)).toBeUndefined()
      let reach = 1
      for (let elapsed = introSeconds(release, fusionTiming); elapsed < end; elapsed += 0.01) {
        const blazing = introTrail(index, elapsed, fusionTiming)!
        expect(blazing.reach).toBeLessThanOrEqual(reach)
        reach = blazing.reach
      }
      expect(introTrail(index, just, fusionTiming)!.reach).toBeLessThan(0.01)
      expect(introTrail(index, end, fusionTiming)).toBeUndefined()
    }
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
const spec = () => ({
  work,
  partner: {
    kind: 'item' as const,
    id: 'prop',
  },
  images: ['work.jxl'],
  latches: ['charge', 'charge'] as const,
  effects: [],
})
describe('fusion', () => {
  const timing = {
    intro: 0.08,
    lull: 0.04,
    image: 0.02,
    imageLead: 0,
    imageFadeout: 0.0048,
    imageGap: 0,
    minimum: 0.3,
    climax: 0.04,
    afterglow: 0.03,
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
    await new Promise(resolve => setTimeout(resolve, (timing.afterglow + 0.1) * 1000))
    expect(fusion.closed).toBe(true)
    expect(closed).toBe(1)
    expect(released).toBe(1)
  })
  test('an effect that goes on longer than the afterglow keeps the portal open until it is over', async () => {
    const plain = new Fusion(spec(), {
      frame,
      timing,
    })
    expect(plain.afterglow).toBe(timing.afterglow)
    plain.abort()
    const fusion = new Fusion({
      ...spec(),
      effects: [new LingeringEffect],
    }, {
      frame,
      timing,
    })
    expect(fusion.afterglow).toBe(0.2)
    await fusion.succeed(new Blob(['result']))
    fusion.emerge()
    await new Promise(resolve => setTimeout(resolve, (timing.afterglow + 0.05) * 1000))
    expect(fusion.closed).toBe(false)
    await new Promise(resolve => setTimeout(resolve, 0.2 * 1000))
    expect(fusion.closed).toBe(true)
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
    expect(fusion.spec.images).toEqual(['work.jxl'])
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
