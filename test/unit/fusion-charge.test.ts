import {describe, expect, test} from 'bun:test'

import {inhalationIds} from '../../src/inhalations/choice.ts'
import {cueIds, scoreWindow} from '../../src/lib/audio/inhalation/choice.ts'
import {synthesize} from '../../src/lib/audio/inhalation/presets.ts'
import {chargePeak, chargeShape, chargeWarp, intakeAge, intakeTime} from '../../src/lib/gallery/fusion/charge.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import {implosion, inhalationProgress, introSeconds, warpReach} from '../../src/lib/gallery/fusion/intro.ts'
import RealityWarp from '../../src/lib/gallery/fusion/RealityWarp.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'

describe('Vacuum', () => {
  test('each stream rushes ahead of its time from the squeeze to the snap and stays ahead through the rebound', () => {
    for (const id of inhalationIds) {
      const lead = (time: number) => intakeAge(time, 1, id) - time
      expect(lead(chargePeak)).toBeGreaterThan(Math.max(0, lead(chargePeak - 0.08)))
      expect(lead(chargePeak + 0.38 * (1 - chargePeak))).toBeGreaterThan(0)
    }
  })
  test('it only moves the intake forward, even at the extremes of its power, and leaves it alone without any', () => {
    for (const id of inhalationIds) {
      for (const power of [0, 0.4, 1, 1.5]) {
        let previous = -1
        for (let frame = 0; frame <= 240; frame++) {
          const age = frame / 240
          const now = intakeAge(age, power, id)
          expect(now).toBeGreaterThan(previous)
          if (!power || age <= 0.04 || age === 1) {
            expect(now).toBe(age)
          }
          previous = now
        }
      }
    }
  })
  test('it snaps open right on the half beat of any breath and hands back cleanly', () => {
    for (const count of [2, 3, 4]) {
      const timing = fusionTimingFor(count)
      const from = introSeconds(implosion, timing)
      const to = introSeconds(timing.rhythm.beats[0], timing)
      const peak = chargeShape(inhalationProgress((from + to) / 2, timing))
      expect(peak.heat).toBeGreaterThanOrEqual(1 - 1e-8)
      for (let frame = 0; frame <= 240; frame++) {
        const state = chargeShape(frame / 240)
        expect(state.heat).toBeLessThanOrEqual(peak.heat + 1e-8)
        if (frame === 0 || frame === 240) {
          expect(Object.values(state).every(value => value === 0)).toBe(true)
        }
      }
    }
  })
  test('the live Crown follows the squeeze and the flare without moving the radius at emission', () => {
    const timing = fusionTimingFor(2)
    const at = (age: number, canceledAt?: number) => portalEnvelope((1 + age) * timing.lull, undefined, undefined, timing, 2, canceledAt)
    const squeeze = at(0.42)
    const snap = at(0.5)
    expect(squeeze.size).toBeLessThan(snap.size * 0.5)
    expect(snap.pulseSize).toBeCloseTo(squeeze.pulseSize, 8)
    expect(snap.pulseSwell).toBeCloseTo(snap.size / snap.pulseSize, 8)
    expect(snap.charge!.age).toBeCloseTo(0.5)
    expect(at(0.5, 2).charge).toBeUndefined()
    expect(at(1).charge).toBeUndefined()
    for (const id of inhalationIds) {
      expect(inhalationProgress(intakeTime(snap.charge!, timing, id), timing)).toBeCloseTo(intakeAge(0.5, 1, id), 9)
    }
    const warp = new RealityWarp
    warp.visible = false
    chargeWarp(warp, squeeze.charge!)
    expect(warp.visible).toBe(true)
    expect(warp.uniforms.reach.value).toBeLessThan(warpReach)
    expect(warp.uniforms.pull.value).toBeGreaterThan(0)
    warp.dispose()
  })
})
describe('inhalation scores', () => {
  test('the introduction chooses the score’s duration', () => {
    expect([2, 3, 4].map(count => scoreWindow(fusionTimingFor(count)).length)).toEqual([64_000, 96_000, 64_000])
  })
  for (const id of cueIds) {
    test(`${id} accents the midpoint in stereo, with room for a tail and the next latch`, () => {
      for (const length of [64_000, 96_000]) {
        const {left, right, bed} = synthesize(id, length)
        expect(bed[0]).toBe(1)
        expect(bed[length / 2]).toBeCloseTo(0.46, 1)
        expect(bed.at(-1)).toBe(1)
        expect(Bun.hash(left)).not.toBe(Bun.hash(right))
        for (const channel of [left, right]) {
          expect(channel.length).toBe(length)
          expect(channel[0]).toBeCloseTo(0, 7)
          expect(channel.subarray(-2200).every(sample => sample === 0)).toBe(true)
          expect(channel.every(sample => Math.abs(sample) < 0.69)).toBe(true)
          expect(channel.subarray(length / 2, length / 2 + 2400).some(sample => Math.abs(sample) > 0.08)).toBe(true)
          expect(channel.subarray(length * 0.75).some(sample => Math.abs(sample) > 0.001)).toBe(true)
        }
      }
    })
  }
})
