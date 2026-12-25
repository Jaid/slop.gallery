import {lerp, smoothstep} from 'math'

import {sampleRate} from './choice.ts'

/** Time is relative to the snap, in seconds. Frequencies are always Hz, even when moving the snap. */
type Voice = {
  at: number
  attack: number
  /** shape of the pitch glide, 1 for an exponential sweep, higher for a steeper finish */
  bend?: number
  end?: number
  frequency: number
  gain: number
  length: number
  /** left to right, −1 to 1. A pair sweeps between its two positions. */
  pan?: readonly [number, number] | number
  /** how quickly the note dies after its attack, in e-folds */
  release?: number
  rise?: number
}
type Tone = Voice & {
  /** frequency multiple and depth in radians of a phase modulator */
  fm?: readonly [number, number]
  partials?: ReadonlyArray<number>
}

const turn = Math.PI * 2
/** A state-variable bandpass. Keep both integrators running as its center frequency changes. */
function resonance(q: number) {
  let low = 0
  let band = 0
  const k = 1 / q
  return (input: number, frequency: number) => {
    const g = Math.tan(Math.PI * frequency / sampleRate)
    const v = (band + g * (input - low)) / (1 + g * (g + k))
    const w = low + g * v
    band = 2 * v - band
    low = 2 * w - low
    return v
  }
}

/** A short, repeatable stereo cue. All voices sum before metering or changing gain. No audio files or live nodes to reschedule on a seek. */
export default class Cue {
  readonly left: Float32Array
  /** how long it rings on past the first introduction, in seconds */
  readonly linger: number
  readonly peak: number
  readonly right: Float32Array
  /** the time from the snap to the first introduction, in seconds */
  readonly tail: number
  private seed = 0x17_AC_12_35

  constructor(length: number, peak: number, ring: number) {
    this.left = new Float32Array(length + ring)
    this.right = new Float32Array(length + ring)
    this.linger = ring / sampleRate
    this.peak = peak / sampleRate
    this.tail = (length - peak) / sampleRate
  }

  /** A moving band of wind, water or static. A state-variable bandpass keeps its resonance as the center sweeps. */
  air(voice: Voice, q: number) {
    const filter = resonance(q)
    const k = 1 / q
    this.voice(voice, frequency => filter(this.random() * 2 - 1, frequency) * k)
  }

  /** Short, decorrelated reflections. From the first introduction on, all of it gives way to the ingredients, without ever stopping short. */
  finish(room: number) {
    const {left, linger, peak, right, tail} = this
    for (let i = 0; i < left.length; i++) {
      left[i] += room * ((right[i - 1121] ?? 0) - 0.53 * (left[i - 2557] ?? 0))
      right[i] += room * ((left[i - 1439] ?? 0) - 0.47 * (right[i - 3167] ?? 0))
    }
    for (let i = 0; i < left.length; i++) {
      const time = (i + 1) / sampleRate
      const gone = Math.max(0, time - peak - tail) / linger
      const edge = smoothstep(0, 0.018, i / sampleRate) * (1 - gone) ** 2
      left[i] *= edge
      right[i] *= edge
    }
  }

  /** An early return on each side and a diffuse stereo tail. Write backward so the later returns don’t feed themselves. */
  hall(wet: number) {
    const {left, right} = this
    for (let i = left.length - 1; i >= 0; i--) {
      left[i] += wet * ((right[i - 2161] ?? 0) - 0.62 * (left[i - 3989] ?? 0) + 0.47 * (right[i - 5987] ?? 0) - 0.31 * (right[i - 8861] ?? 0))
      right[i] += wet * ((left[i - 2689] ?? 0) - 0.73 * (right[i - 4319] ?? 0) + 0.53 * (left[i - 6317] ?? 0) - 0.34 * (left[i - 8053] ?? 0))
    }
  }

  random() {
    this.seed ^= this.seed << 13
    this.seed ^= this.seed >>> 17
    this.seed ^= this.seed << 5
    return (this.seed >>> 0) / 4_294_967_296
  }

  tone({fm, partials = [], ...voice}: Tone) {
    this.wave(voice, (phase, t) => {
      const wave = fm ? phase + fm[1] * (1 - t) ** 2 * Math.sin(phase * fm[0]) : phase
      let sample = Math.sin(wave)
      let harmonic = 2
      for (const partial of partials) {
        sample += partial * Math.sin(wave * harmonic++)
      }
      return sample
    })
  }

  /** A custom oscillator on the same pitch glide as a plain tone. Phase stays continuous through bends. Besides how far the voice has come, from 0 to 1, it can follow the seconds since its start, which go on while it rings on. */
  wave(voice: Voice, sample: (phase: number, t: number, time: number) => number) {
    let phase = 0
    this.voice(voice, (frequency, t, time) => {
      phase += turn * frequency / sampleRate
      return sample(phase, t, time)
    })
  }

  private voice({at, attack, bend = 1, frequency, end = frequency, gain, length, pan = 0, release = 5, rise = 1}: Voice, sample: (frequency: number, t: number, time: number) => number) {
    const start = Math.round((this.peak + at) * sampleRate)
    const count = Math.round(length * sampleRate)
    const up = Math.min(attack / length, 0.99)
    const [from, to] = typeof pan === 'number' ? [pan, pan] : pan
    const glide = Math.log(end / frequency)
    // A note held until the first introduction doesn’t stop there. It rings on, dying away at the pace it has.
    const rings = at < this.tail && at + length > this.tail - 1e-6
    // Nine e-folds are 78 dB.
    const last = rings ? count * (up + (1 - up) * 9 / release) : count
    for (let i = Math.max(0, -start); i < last && start + i < this.left.length; i++) {
      const since = i / count
      const t = Math.min(1, since)
      const pitch = glide ? frequency * Math.exp(glide * t ** bend) : frequency
      const decay = Math.exp(-release * (since - up) / (1 - up))
      const envelope = t < up ? smoothstep(0, up, t) ** rise : decay * (rings ? 1 : smoothstep(1, up + (1 - up) * 0.8, t))
      const value = sample(pitch, t, i / sampleRate) * envelope * gain
      const balance = lerp(from, to, t)
      this.left[start + i] += value * Math.sqrt(0.5 * (1 - balance))
      this.right[start + i] += value * Math.sqrt(0.5 * (1 + balance))
    }
  }
}
