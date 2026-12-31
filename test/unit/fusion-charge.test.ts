import type {CueId} from '../../src/lib/audio/inhalation/choice.ts'

import {describe, expect, test} from 'bun:test'

import {cueIds, linger, sampleRate, scoreWindow, soundFor} from '../../src/lib/audio/inhalation/choice.ts'
import {synthesize} from '../../src/lib/audio/inhalation/presets.ts'
import {chargePinch, chargeShape, chargeWarp} from '../../src/lib/gallery/fusion/charge.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import {implosion, inhalationProgress, introSeconds, warpReach} from '../../src/lib/gallery/fusion/intro.ts'
import RealityWarp from '../../src/lib/gallery/fusion/RealityWarp.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'

/** The beginning of the SHA-256 of every score by its length: they play on a canvas of procedural-audio, which must not change a sample of them. Another engine may round differently, so if all of these break along with an update of Bun, take them anew from the same code. */
const prints: Record<CueId, Record<number, string>> = {
  backwash: {
    64_000: '1891ea2db0220016',
    96_000: 'a85c20b287f1d0fc',
  },
  bullettime: {
    64_000: '63396733eafe0d21',
    96_000: '8679f57ee9ccf427',
  },
  fireworks: {
    64_000: 'f8b32f331ce77058',
    96_000: 'd117eddf9ed9af53',
  },
  highvoltage: {
    64_000: '9bbe48234a85519e',
    96_000: '3eabc77e277c601c',
  },
  glasshouse: {
    64_000: '79b9c92d0fbc8235',
    96_000: '1789b6cbd058d2f5',
  },
  jetstream: {
    64_000: '11deb253c57c78b3',
    96_000: '78cd696d14367e5d',
  },
  flashboil: {
    64_000: '99df3170e3953461',
    96_000: '538c969d773b24b0',
  },
}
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
  test('the introduction chooses the score’s duration', () => {
    expect([2, 3, 4].map(count => scoreWindow(fusionTimingFor(count)).length)).toEqual([64_000, 96_000, 64_000])
  })
  for (const id of cueIds) {
    test(`${id} stays the same, accents the midpoint in stereo and rings on past the next latch without stopping short`, () => {
      for (const length of [64_000, 96_000]) {
        const {left, right, bed} = synthesize(id, length)
        const hasher = new Bun.CryptoHasher('sha256')
        for (const channel of [left, right, bed]) {
          hasher.update(channel)
        }
        expect(hasher.digest('hex').slice(0, 16)).toBe(prints[id][length])
        expect(bed).toHaveLength(length)
        expect(bed[0]).toBe(1)
        expect(bed[length / 2]).toBeCloseTo(0.46, 1)
        expect(bed.at(-1)).toBe(1)
        expect(Bun.hash(left)).not.toBe(Bun.hash(right))
        for (const channel of [left, right]) {
          expect(channel.length).toBe(length + linger * sampleRate)
          expect(channel[0]).toBeCloseTo(0, 7)
          expect(channel.at(-1)).toBeCloseTo(0, 7)
          expect(channel.every(sample => Math.abs(sample) < 0.69)).toBe(true)
          expect(channel.subarray(length / 2, length / 2 + 2400).some(sample => Math.abs(sample) > 0.08)).toBe(true)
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
