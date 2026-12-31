import {clamp, lerp, smoothstep} from 'math'

import {seededNoise, wander} from '../noise.ts'
import toBuffer from '../toBuffer.ts'
import tune from '../tune.ts'
import StateVariableFilter from './StateVariableFilter.ts'

export type CanvasOptions = {
  /** samples it lasts */
  length: number
  /** whether it goes round: whatever rings on past its end does so at its beginning, so it has no seam */
  loop?: boolean
  /** whether it has a single channel, which leaves out every pan, like for a tone of an instrument */
  mono?: boolean
  /** seconds from its start to time zero, which every voice counts from, 0 by default */
  origin?: number
  /** what it rolls, from 0 up to 1, in place of a `seed` */
  random?: () => number
  /** samples per second, 48 000 by default */
  sampleRate?: number
  /** what it rolls: the same seed rolls the same, while without one, it rolls differently every time */
  seed?: string
}
/** a note, from when it sets in to where it has gone by its end */
export type CanvasVoice = {
  /** seconds from time zero until it sets in */
  at: number
  /** seconds it takes to rise */
  attack: number
  /** the shape of its glide, 1 for an exponential one, higher for a steeper finish */
  bend?: number
  /** the hertz it glides to by its end */
  end?: number
  /** the hertz it begins with */
  frequency: number
  gain: number
  /** seconds from its onset to silence */
  length: number
  /** where between the ears it is, from −1 (left) to 1 (right), or where it moves from and to */
  pan?: readonly [from: number, to: number] | number
  /** how fast it dies away once it has risen, in e-folds over the rest of its length, 5 by default */
  release?: number
  /** whether it rings on past its length, dying away at the pace it has instead of falling silent by then */
  rings?: boolean
  /** the power its rise is taken to, 1 by default, higher for one that comes in later */
  rise?: number
}
export type CanvasTone = CanvasVoice & {
  /** the frequency of a phase modulator, as a multiple of its own, and its depth in radians, which wears off by the end */
  fm?: readonly [ratio: number, depth: number]
  /** how loud each partial after the fundamental is */
  partials?: ReadonlyArray<number>
}
/** A wave at a `phase` in radians, which goes on smoothly through any glide. `t` tells how far the voice has come, from 0 to 1, `time` the seconds since its onset, which go on while it rings on, and `frequency` the hertz it has got to, to leave out partials the sample rate has no room for. */
export type Oscillator = (phase: number, t: number, time: number, frequency: number) => number
/** What becomes of each sample in turn, `time` seconds from time zero. */
export type Effect = (sample: number, time: number) => number

const turn = 2 * Math.PI
/** seconds a filter gets at least to settle */
const leastSettling = 1
/** Rolls from 0 up to 1, the same for the same seed. */
function seededRolls(seed: string) {
  const next = seededNoise(seed)
  return () => (next() + 1) / 2
}

/**
 * Samples to play voices onto, offline and without an audio context, like in a worker or a script. All of them add up before anything is leveled, and each is placed on the sample.
 * A pan here keeps the power at `√(½(1 ∓ pan))`, where a `SoundLoop` takes the sine and the cosine of an angle: the same at either side and in the middle, but in between, the loop’s lie a little farther out.
 */
export default class Canvas {
  readonly left: Float32Array<ArrayBuffer>
  readonly loop: boolean
  readonly origin: number
  /** the next of its rolls, from 0 up to 1 */
  readonly random: () => number
  /** the very same samples as {@link left} on a mono canvas */
  readonly right: Float32Array<ArrayBuffer>
  readonly sampleRate: number

  constructor({length, loop = false, mono = false, origin = 0, random, sampleRate = 48_000, seed}: CanvasOptions) {
    this.left = new Float32Array(length)
    this.right = mono ? this.left : new Float32Array(length)
    this.loop = loop
    this.origin = origin
    this.random = random ?? (seed === undefined ? Math.random : seededRolls(seed))
    this.sampleRate = sampleRate
  }

  /** its samples, for one ear after the other or for both at once */
  get channels() {
    return this.mono ? [this.left] : [this.left, this.right]
  }

  get mono() {
    return this.left === this.right
  }

  /** the samples a loop goes round before what a filter makes of it counts: whole rounds, for at least a second */
  private get settling() {
    const {length} = this.left
    return Math.ceil(leastSettling * this.sampleRate / length) * length
  }

  /** A moving band of noise, like wind, water or static, which stays as loud however narrow `q` makes it at its middle. */
  air(voice: CanvasVoice, q: number) {
    const filter = new StateVariableFilter(this.sampleRate, q)
    this.voice(voice, frequency => filter.feed(this.random() * 2 - 1, frequency).band)
  }

  /** Noise through a filter that never stops, whose `shape` tells the hertz, the gain and the pan by the seconds from time zero. It is the same noise every time round, so if the shape comes back to where it began as well, a loop has no seam. */
  bed(q: number, shape: (time: number) => readonly [frequency: number, gain: number, pan: number]) {
    const {length} = this.left
    const noise = new Float32Array(length)
    for (let index = 0; index < length; index++) {
      noise[index] = this.random() * 2 - 1
    }
    const {settling} = this
    const filter = new StateVariableFilter(this.sampleRate, q)
    for (let index = -settling; index < length; index++) {
      const at = index < 0 ? (index + settling) % length : index
      const [frequency, gain, pan] = shape(this.timeAt(at))
      const value = filter.feed(noise[at], frequency).band * gain
      if (index >= 0) {
        this.write(at, value, pan)
      }
    }
  }

  /** An empty canvas like this one, with the same rolls. */
  blank(): Canvas {
    return new Canvas({
      length: this.left.length,
      loop: this.loop,
      mono: this.mono,
      origin: this.origin,
      random: this.random,
      sampleRate: this.sampleRate,
    })
  }

  /** Plays onto a {@link blank} canvas, which joins this one through effects of its own, see {@link through}. */
  bus(play: (own: ReturnType<this['blank']>) => void, chain: () => Effect) {
    const own = this.blank()
    play(own as ReturnType<this['blank']>)
    this.send(own, chain)
  }

  /** A sound that never stops, whose `sample` tells its value and its pan by the seconds from time zero. For a loop, give it frequencies that {@link tune} returns and a {@link wander} to move with, which come back to where they began. */
  hold(sample: (time: number) => readonly [value: number, pan: number]) {
    const {length} = this.left
    for (let index = 0; index < length; index++) {
      const [value, pan] = sample(this.timeAt(index))
      this.write(index, value, pan)
    }
  }

  /** Runs all that has played so far through effects, `chain` making them for each channel. A loop goes round once before it counts, for at least a second, so they have settled by the seam. */
  through(chain: () => Effect) {
    this.send(this, chain)
  }

  /** All that has played so far as a buffer of `context`, to play once or, for a loop, with `loop` set on its source. */
  toBuffer(context: BaseAudioContext) {
    return toBuffer(context, this.channels, this.sampleRate)
  }

  /** A sine with any partials, modulated or not. */
  tone({fm, partials = [], ...voice}: CanvasTone) {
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

  /** The frequency nearest to `frequency` that has come back to where it began by the end of the canvas. */
  tune(frequency: number) {
    return tune(frequency, this.left.length, this.sampleRate)
  }

  protected voice({at, attack, bend = 1, frequency, end = frequency, gain, length, pan = 0, release = 5, rings = false, rise = 1}: CanvasVoice, sample: (frequency: number, t: number, time: number) => number) {
    const {left, loop, mono, right, sampleRate} = this
    const size = left.length
    const start = Math.round((this.origin + at) * sampleRate)
    const count = Math.round(length * sampleRate)
    const up = Math.min(attack / length, 0.99)
    const [from, to] = (typeof pan === 'number' ? [pan, pan] : pan).map(side => clamp(side, -1, 1))
    const glide = Math.log(end / frequency)
    // Nine e-folds are 78 dB.
    const last = rings ? count * (up + (1 - up) * 9 / release) : count
    if (loop && last === Infinity) {
      throw new RangeError('A voice that never dies away would go round forever. Use `hold` for one.')
    }
    const first = loop ? 0 : Math.max(0, -start)
    let place = loop ? (start % size + size) % size : start + first
    for (let index = first; index < last && (loop || place < size); index++, place++) {
      if (place === size) {
        place = 0
      }
      const since = index / count
      const t = Math.min(1, since)
      const pitch = glide ? frequency * Math.exp(glide * t ** bend) : frequency
      const decay = Math.exp(-release * (since - up) / (1 - up))
      const envelope = t < up ? smoothstep(0, up, t) ** rise : decay * (rings ? 1 : smoothstep(1, up + (1 - up) * 0.8, t))
      const value = sample(pitch, t, index / sampleRate) * envelope * gain
      if (mono) {
        left[place] += value
        continue
      }
      const balance = lerp(from, to, t)
      left[place] += value * Math.sqrt(0.5 * (1 - balance))
      right[place] += value * Math.sqrt(0.5 * (1 + balance))
    }
  }

  /** A share from 0 to 1 by the seconds from time zero, which wanders to another one about `rate` times a second and comes back to where it began by the end. The more `peaky`, the longer it stays low between its highs. */
  wander(rate: number, peaky = 1) {
    const seconds = this.left.length / this.sampleRate
    const targets = Float64Array.from({length: Math.max(2, Math.round(rate * seconds))}, () => this.random() ** peaky)
    const walk = wander(targets)
    return (time: number) => walk((time + this.origin) * targets.length / seconds)
  }

  /** An oscillator of any making, with the pitch, the envelope and the pan of a {@link tone}. */
  wave(voice: CanvasVoice, oscillator: Oscillator) {
    const {sampleRate} = this
    let phase = 0
    this.voice(voice, (frequency, t, time) => {
      phase += turn * frequency / sampleRate
      return oscillator(phase, t, time, frequency)
    })
  }

  /** Runs `source` through effects into this canvas, on top of what is there or, if it is this one itself, in its place. */
  private send(source: Canvas, chain: () => Effect) {
    const replaces = source === this
    const rehearsal = this.loop ? this.settling : 0
    for (const [channel, to] of this.channels.entries()) {
      const from = source.channels[channel]
      const {length} = from
      const effect = chain()
      for (let index = 0; index < rehearsal; index++) {
        effect(from[index % length], this.timeAt(index % length))
      }
      for (let index = 0; index < length; index++) {
        const value = effect(from[index], this.timeAt(index))
        to[index] = replaces ? value : to[index] + value
      }
    }
  }

  private timeAt(index: number) {
    return index / this.sampleRate - this.origin
  }

  private write(index: number, value: number, pan: number) {
    if (this.mono) {
      this.left[index] += value
      return
    }
    const balance = clamp(pan, -1, 1)
    this.left[index] += value * Math.sqrt(0.5 * (1 - balance))
    this.right[index] += value * Math.sqrt(0.5 * (1 + balance))
  }
}
