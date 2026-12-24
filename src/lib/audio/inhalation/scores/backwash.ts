import type Cue from '../Cue.ts'

import {ramp} from '../../../gallery/fusion/ramp.ts'
import {sampleRate} from '../choice.ts'
import {sides, turn} from '../voices.ts'

/** Two bass strands converge on the snap. The hit breaks into water, and bubbles rush into the gaps between its fading pulses. */
export default function backwash(cue: Cue) {
  const {peak, tail} = cue
  // Two bass strands converge on the snap. Each pulse comes back wetter than the last.
  for (const side of sides) {
    cue.wave({
      at: -peak * 0.9,
      length: peak * 0.9,
      attack: peak * 0.9 - 0.039,
      frequency: side < 0 ? 39 : 113,
      end: 91,
      gain: 0.26,
      pan: [side * 0.85, 0],
    }, (phase, t) => {
      const fold = Math.sin(phase * 2.01) * (4 - 3.6 * t)
      return Math.tanh(2.75 * Math.sin(phase + fold))
    })
  }
  cue.wave({
    at: 0,
    attack: 0.003,
    length: tail,
    frequency: 157,
    end: 41,
    bend: 0.195,
    gain: 1.26,
    release: 2.36,
  }, (phase, t, time) => {
    const growl = Math.sin(phase * 2.03) * Math.exp(-3.2 * t)
    return Math.tanh(2.2 * Math.sin(phase + 2.89 * growl)) * gate(time / tail)
  })
  spray(cue)
  cue.finish(0.13)
}
/** When the gate closes on Backwash’s bass, it opens on the spray, ever sooner until the first introduction, then as often as it did by then. */
function gate(t: number) {
  const held = Math.min(1, t)
  return (0.5 + 0.5 * Math.cos(turn * (held * 2.32 + held * held * 1.5 + (t - held) * 5.32))) ** 1.7
}
/** The braid breaking into spray. Excite overlapping air cavities, alternating the polarity of successive pairs so neither strand builds up a pressure offset. */
function spray(cue: Cue) {
  const {left, right, peak, tail} = cue
  const count = Math.round((peak + tail + 0.75 * cue.linger) * 1610)
  for (let i = 0; i < count; i++) {
    const start = Math.floor(sampleRate * (i + cue.random()) / 1610)
    const time = start / sampleRate - peak
    const t = Math.max(0, time / tail)
    const held = Math.min(1, t)
    const ripple = 1 - gate(t)
    const fizz = ramp(-peak * 0.38, 0, time) * (0.069 + 0.39 * ripple) * (1 - 0.75 * held) * Math.exp(-1.7 * (t - held))
    const pitch = 235 + held * 1260 + 331 * ripple
    const frequency = pitch * 2 ** (cue.random() * 2.78 - 1.19)
    const gain = fizz * (i % 4 < 2 ? 1 : -1) * (0.28 + cue.random() ** 2)
    if (!gain) {
      continue
    }
    const pan = Math.sin(i * 2.4) * (0.19 + 0.8 * held)
    const a = gain * Math.sqrt(0.5 - pan * 0.5)
    const b = gain * Math.sqrt(0.5 + pan * 0.5)
    // Larger cavities hum lower and live longer.
    const decay = sampleRate * (0.0016 + 3.6 / frequency)
    const loss = Math.exp(-1 / decay)
    const angle = turn * frequency / sampleRate
    const feedback = 2 * loss * Math.cos(angle)
    let before = 0
    let here = Math.sin(angle)
    const end = Math.min(left.length, start + 7 * decay)
    for (let j = start; j < end; j++) {
      left[j] += a * here
      right[j] += b * here
      const next = feedback * here - loss * loss * before
      before = here
      here = next
    }
  }
}
