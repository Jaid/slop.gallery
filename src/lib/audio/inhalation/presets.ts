import type {CueId} from './choice.ts'

import {smoothstep} from 'math'

import {chargePeak} from '../../gallery/fusion/charge.ts'
import {fusionPulse} from '../../gallery/fusion/timing.ts'
import {linger, sampleRate} from './choice.ts'
import Cue from './Cue.ts'
import backwash from './scores/backwash.ts'
import bullettime from './scores/bullettime.ts'
import fireworks from './scores/fireworks.ts'
import flashboil from './scores/flashboil.ts'
import glasshouse from './scores/glasshouse.ts'
import highvoltage from './scores/highvoltage.ts'
import jetstream from './scores/jetstream.ts'

/** Time zero for every score is the frame Vacuum snaps open, not when the stream first starts. */
const scores: Record<CueId, (cue: Cue) => void> = {
  backwash,
  bullettime,
  fireworks,
  highvoltage,
  glasshouse,
  jetstream,
  flashboil,
}
/** Gains in dB for the short and long scores. Measured once on the deterministic voices at −22.5 LUFS over 400 ms, capped at −16.8 over 50 ms. */
const levels: Record<CueId, readonly [number, number]> = {
  backwash: [-14.4, -15.7],
  bullettime: [-21.8, -22.2],
  fireworks: [-17.6, -17.2],
  highvoltage: [-18.2, -18.7],
  glasshouse: [-19.3, -19.3],
  jetstream: [-17.8, -18.5],
  flashboil: [-10.1, -10.5],
}

/** The score of an inhalation of so many samples, which rings on past its end, and how far the rest of the portal ducks under it until then. */
export function synthesize(id: CueId, length: number) {
  const peak = Math.round(length * chargePeak)
  const cue = new Cue(length, peak, Math.round(linger * sampleRate))
  scores[id](cue)
  const {left, right} = cue
  const gain = 10 ** (levels[id][Number(length > Math.round(fusionPulse * sampleRate))] / 20)
  const bed = new Float32Array(length)
  for (let i = 0; i < left.length; i++) {
    left[i] *= gain
    right[i] *= gain
  }
  for (let i = 0; i < length; i++) {
    // Let the boom before the breath and the first latch through, dipping the rest of the portal under the accent.
    const age = i / length
    const time = (i - peak) / sampleRate
    const breath = smoothstep(0.055, 0.28, age) * (1 - smoothstep(0.72, 0.96, age))
    const dip = smoothstep(-0.09, -0.027, time) * (1 - smoothstep(-0.012, 0.055, time))
    bed[i] = 1 - (0.25 * breath + 0.32 * dip)
  }
  return {
    left,
    right,
    bed,
  }
}
