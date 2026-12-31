import {describe, expect, test} from 'bun:test'

import {cueIds, linger, sampleRate, scoreWindow, soundFor} from '../../src/lib/audio/inhalation/choice.ts'
import {synthesize} from '../../src/lib/audio/inhalation/presets.ts'
import {chargePinch, chargeShape, chargeWarp} from '../../src/lib/gallery/fusion/charge.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import {implosion, inhalationProgress, introSeconds, warpReach} from '../../src/lib/gallery/fusion/intro.ts'
import RealityWarp from '../../src/lib/gallery/fusion/RealityWarp.ts'
import {fusionPulse, fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'

describe('Vacuum', () => {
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
    const squeeze = at(chargePinch)
    const snap = at(0.5)
    expect(squeeze.size).toBeLessThan(snap.size * 0.5)
    expect(snap.pulseSize).toBeCloseTo(squeeze.pulseSize, 8)
    expect(snap.pulseSwell).toBeCloseTo(snap.size / snap.pulseSize, 8)
    expect(snap.charge!.age).toBeCloseTo(0.5)
    expect(at(0.5, 2).charge).toBeUndefined()
    expect(at(1).charge).toBeUndefined()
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
  test('every score belongs to one of the inhalations', () => {
    expect(new Set(Object.values(soundFor))).toEqual(new Set(cueIds))
  })
  const lengths = [2, 3, 4].map(count => scoreWindow(fusionTimingFor(count)).length)
  test('the inhalation lasts one pulse, with an extra half pulse for three ingredients', () => {
    const [two, three, four] = lengths
    expect(two).toBeCloseTo(fusionPulse * sampleRate, 0)
    expect(three).toBeCloseTo(1.5 * fusionPulse * sampleRate, 0)
    expect(four).toBe(two)
  })
  for (const id of cueIds) {
    test(`${id} repeats exactly, accents the midpoint in stereo and rings on past the next latch without stopping short`, () => {
      for (const length of new Set(lengths)) {
        const {left, right, bed} = synthesize(id, length)
        const repeat = synthesize(id, length)
        expect(Bun.hash(left)).toBe(Bun.hash(repeat.left))
        expect(Bun.hash(right)).toBe(Bun.hash(repeat.right))
        expect(Bun.hash(bed)).toBe(Bun.hash(repeat.bed))
        expect(bed).toHaveLength(length)
        expect(bed[0]).toBe(1)
        const midpoint = Math.round(length / 2)
        expect(bed[midpoint]).toBeGreaterThan(0)
        expect(bed[midpoint]).toBeLessThan(bed[Math.round(length / 4)])
        expect(bed.at(-1)).toBe(1)
        expect(Bun.hash(left)).not.toBe(Bun.hash(right))
        for (const channel of [left, right]) {
          expect(channel.length).toBe(length + Math.round(linger * sampleRate))
          expect(channel[0]).toBeCloseTo(0, 7)
          expect(channel.at(-1)).toBeCloseTo(0, 7)
          expect(channel.every(sample => Math.abs(sample) < 1)).toBe(true)
          expect(channel.subarray(midpoint, midpoint + sampleRate / 20).some(sample => Math.abs(sample) > 0.08)).toBe(true)
          expect(channel.subarray(length * 0.75).some(sample => Math.abs(sample) > 0.001)).toBe(true)
        }
        /** how loud a tenth of a second is, so long after the first introduction, in dB */
        const level = (seconds: number) => {
          const from = length + Math.round((seconds - 0.05) * sampleRate)
          const power = [left, right].flatMap(channel => [...channel.subarray(from, from + sampleRate / 10)]).reduce((sum, sample) => sum + sample ** 2, 0)
          return 10 * Math.log10(power)
        }
        // for as long as there is anything left to hear
        for (let seconds = -0.2; level(seconds) > level(0) - 30; seconds += 0.05) {
          expect(level(seconds) - level(seconds + 0.1)).toBeLessThan(17)
        }
        expect(level(0) - level(1)).toBeGreaterThan(20)
      }
    })
  }
})
