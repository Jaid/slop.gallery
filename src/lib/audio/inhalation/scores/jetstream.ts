import type Cue from '../Cue.ts'

import {ramp} from '../../../gallery/fusion/ramp.ts'
import {sampleRate} from '../choice.ts'
import {sides, spread, thump} from '../voices.ts'

/** Things tear past on both sides, ever closer together, each falling in pitch as it goes by. They break the sound barrier with a double boom, and the wake roars off into the distance. */
export default function jetstream(cue: Cue) {
  const {left, right, peak, tail} = cue
  const pass = (at: number, side: number, length: number, gain: number, pitch: number) => {
    const reach = 0.95
    cue.air({
      at,
      attack: length * 0.46,
      bend: 1.7,
      frequency: 2600 * pitch,
      end: 520 * pitch,
      gain,
      length,
      pan: [-side * reach, side * reach],
      release: 3.4,
      rise: 2.2,
    }, 1.5)
    // The whistle inside the rush tells how fast it was.
    cue.wave({
      at,
      attack: length * 0.48,
      bend: 2.1,
      frequency: 1180 * pitch,
      end: 640 * pitch,
      gain: gain * 0.34,
      length,
      pan: [-side * reach, side * reach],
      release: 4,
      rise: 2.6,
    }, (p, t) => Math.sin(p + 0.8 * Math.sin(p * 0.5 + t * 9)))
  }
  const passes = 9
  for (let i = 0; i < passes; i++) {
    const t = i / passes
    const length = peak * (0.25 - 0.13 * t)
    pass(-peak * (0.055 + 0.94 * (1 - t) ** 1.35), i % 2 ? 1 : -1, length, 0.6 + 0.85 * t, 0.72 + 0.6 * t + 0.12 * spread(cue))
  }
  for (const side of sides) {
    cue.air({
      at: -peak,
      attack: peak - 0.05,
      frequency: 210,
      end: 2900,
      gain: 0.3,
      length: peak - 0.01,
      pan: [side, side * 0.3],
      rise: 2.3,
    }, 0.9)
    // Two shocks, from the nose and from the tail: the pressure jumps, sags through zero and jumps back.
    for (const [i, late] of [0.001, 0.043].entries()) {
      const from = Math.round((peak + late + (side > 0 ? 0.0011 : 0)) * sampleRate)
      const count = Math.round(0.034 * sampleRate)
      const channel = side < 0 ? left : right
      for (let j = 0; j < count && from + j < channel.length; j++) {
        const t = j / count
        channel[from + j] += (1 - 2 * t) * ramp(0, 0.02, t) * ramp(0, 0.03, 1 - t) * (i ? 1.2 : 1.55)
      }
    }
    cue.air({
      at: 0,
      attack: 0.004,
      bend: 0.7,
      frequency: 3300,
      end: 240,
      gain: 1.85,
      length: tail,
      pan: [side * 0.25, side],
      release: 2.5,
    }, 0.75)
    cue.air({
      at: 0.02,
      attack: 0.06,
      frequency: 150,
      end: 62,
      gain: 2.1,
      length: tail - 0.02,
      pan: side * 0.7,
      release: 2.2,
    }, 1.1)
  }
  thump(cue, 1.7, 118)
  // Stragglers, farther and farther away.
  for (const [i, [part, gain, pitch]] of ([[0.17, 1.9, 0.86], [0.36, 1.6, 0.72], [0.55, 1.3, 0.58], [0.74, 1, 0.5], [0.98, 0.7, 0.44], [1.3, 0.4, 0.4]] as const).entries()) {
    pass(tail * part, i % 2 ? -1 : 1, tail * (0.34 + 0.17 * Math.max(0, i - 2)), gain, pitch)
  }
  cue.hall(0.1)
  cue.finish(0.15)
}
