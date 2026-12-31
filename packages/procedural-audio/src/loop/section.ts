import type {ToneLayer} from './Tone.ts'
import type StableRandom from 'stable-random'

import {doubleRate} from './Tone.ts'

/** several players or singers holding one note in unison, each with a pitch and a vibrato of their own */
export type Section = {
  /** how many cents apart neighbors are tuned, a little more or less at random */
  detune: number
  frequency: number
  /** how loud each harmonic is, from the fundamental on */
  harmonics: ReadonlyArray<number>
  /** where each of them sits, see `ToneLayer` */
  seats: ReadonlyArray<number>
  /** how far the pitch wavers, as a share of it */
  vibrato: number
}

const tau = 2 * Math.PI
/** samples the phase is rotated for before it is computed exactly again */
const block = 16

/** Renders every player of a section holding its note for `duration` seconds, at half of `sampleRate`, which is plenty for harmonics below 6 kHz. */
export default function renderSection(random: StableRandom, sampleRate: number, duration: number, {detune, frequency, harmonics, seats, vibrato}: Section): Array<ToneLayer> {
  const rate = sampleRate / 2
  const levels = Float64Array.from(harmonics)
  return seats.map((side, player) => {
    const samples = new Float32Array(Math.round(duration * rate))
    const own = random.makeChild(['player', player])
    const pitch = tau * frequency * 2 ** (detune * (player - (seats.length - 1) / 2 + own.rollRadius(0.3)) / 1200) / rate
    const speed = tau * own.makeChild('speed').vary(4.9, 0.6) * block / rate
    const wobble = own.makeChild('wobble').roll() * tau
    let phase = own.makeChild('phase').roll() * tau
    for (let start = 0; start < samples.length; start += block) {
      // The vibrato sets in over the first moments of the note.
      const depth = vibrato * Math.min(1, start / (1.6 * rate))
      const step = pitch * (1 + depth * Math.sin(wobble + speed * start / block))
      const stepCos = Math.cos(step)
      const stepSin = Math.sin(step)
      let sin = Math.sin(phase)
      let cos = Math.cos(phase)
      const end = Math.min(samples.length, start + block)
      for (let index = start; index < end; index++) {
        // The sum of all harmonics from a single sine and cosine, by Clenshaw’s recurrence.
        const twice = 2 * cos
        let sum = 0
        let before = 0
        for (let number = levels.length - 1; number >= 0; number--) {
          const next = levels[number] + twice * sum - before
          before = sum
          sum = next
        }
        samples[index] = sum * sin
        const turned = sin * stepCos + cos * stepSin
        cos = cos * stepCos - sin * stepSin
        sin = turned
      }
      phase = (phase + step * block) % tau
    }
    return {
      samples: doubleRate(samples),
      side,
    }
  })
}

/** The levels of the harmonics of `frequency` up to 2.6 kHz, twelve at most, as `weigh` tells for the hertz and the number of each, leaving out the last ones where nobody would hear them. */
export function spectrum(frequency: number, weigh: (frequency: number, number: number) => number) {
  const levels = Array.from({length: Math.max(1, Math.min(12, Math.floor(2600 / frequency)))}, (_, index) => weigh(frequency * (index + 1), index + 1))
  const least = Math.max(...levels) * 0.006
  return levels.slice(0, levels.findLastIndex(level => level >= least) + 1)
}
