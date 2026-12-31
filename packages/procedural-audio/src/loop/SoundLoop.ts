import type {Chord} from './harmony.ts'
import type {Instrument, Note} from './Stage.ts'
import type {StableRandomOptions, StableSeed} from 'stable-random'

import getSeed from 'get-seed'
import {clamp} from 'math'
import StableRandom from 'stable-random'

import {progression} from './harmony.ts'
import Stage from './Stage.ts'

/** how loud each part sounds, 1 being as its instrument plays it; a part left out or at 0 is silent and costs nothing */
export type Levels<Part extends string = string> = Readonly<Partial<Record<Part, number>>>
export type SoundLoopOptions<Part extends string = string> = Pick<StableRandomOptions, 'id'> & {
  /** seconds the loop lasts, at least 1 */
  duration: number
  /** the parts and what plays them; the name of a part belongs to what it rolls, so renaming one rerolls it */
  instruments: Readonly<Record<Part, Instrument>>
  /** the exact number of samples it lasts, by default those of its `duration`; one that differs a little, like for a film whose last frame runs over, stretches the same notes over it */
  length?: number
  /** the hertz of the note everything is tuned to, by default rolled between 100 and 156 */
  root?: number
  /** samples per second, 48 000 by default */
  sampleRate?: number
  /** the take it plays, by default a random one; the same seed, ID, duration and parts always sound the same */
  seed?: StableSeed
}
export type MixOptions = {
  /** samples to mix, by default the whole loop */
  count?: number
  /** the sample to start at, 0 by default; it may be negative or lie beyond the end, as the loop goes round */
  start?: number
  /** takes only every so many samples, for a rough look */
  stride?: number
}
export type PrepareOptions = {signal?: AbortSignal}

/** milliseconds of rendering before the page gets a turn */
const turn = 4
/** Lets the page go first. Chromium puts frames off by up to 100 ms for any task but those in the background. */
const yieldTurn = () => ('scheduler' in globalThis ? scheduler.postTask(() => {}, {priority: 'background'}) : new Promise<void>(resolve => {
  setTimeout(resolve)
}))

/**
 * Seeded ambience that loops without a seam. Its notes lie on a circle, so whatever still rings at the end rings on over the beginning, and any stretch of it can be mixed on its own, in any order, sample by sample the same as in one go.
 * It needs no audio context: play it live with a `LoopPlayer`, take it as an `AudioBuffer` or mix it into a film. Making one only rolls its notes. Each is rendered when it is first heard, or ahead with {@link prepare}.
 */
export default class SoundLoop<Part extends string = string> {
  readonly duration: number
  /** the samples it lasts */
  readonly length: number
  readonly parts: ReadonlyArray<Part>
  /** the hertz of the note everything is tuned to */
  readonly root: number
  readonly sampleRate: number
  readonly seed: StableSeed
  private readonly chords: ReadonlyArray<Chord>
  private readonly options: SoundLoopOptions<Part>
  private readonly random: StableRandom
  private readonly scores = new Map<Part, ReadonlyArray<Note>>

  constructor(options: SoundLoopOptions<Part>) {
    const {duration, id, instruments, sampleRate = 48_000, seed = getSeed(), length = Math.round(duration * sampleRate)} = options
    if (!(Number.isFinite(duration) && duration >= 1)) {
      throw new RangeError('A loop has to last at least a second.')
    }
    if (!Number.isSafeInteger(length) || length < 1) {
      throw new RangeError('The length of a loop has to be a positive number of samples.')
    }
    this.options = options
    this.duration = duration
    this.length = length
    this.sampleRate = sampleRate
    this.seed = seed
    this.parts = Object.keys(instruments) as Array<Part>
    this.random = new StableRandom({
      seed,
      id,
    })
    this.root = options.root ?? this.random.makeChild('root').vary(128, 28)
    this.chords = progression(this.random.makeChild('harmony'), duration)
  }

  /** Whether every note heard at `levels` is rendered. */
  isPrepared(levels: Levels<Part>) {
    return this.heard(levels).every(part => this.score(part).every(({tone}) => tone.ready))
  }

  /** Mixes a stretch of the loop into samples for the left and the right ear. */
  mix(levels: Levels<Part>, {count = this.length, start = 0, stride = 1}: MixOptions = {}): [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>] {
    const left = new Float32Array(count)
    const right = new Float32Array(count)
    const end = start + count * stride
    for (const part of this.heard(levels)) {
      const level = levels[part]!
      for (const {at, gain, pan, tone} of this.score(part)) {
        // the first copy of the note, going round, that has not yet fallen silent by the start
        const first = at + this.length * Math.ceil((start - at - tone.length + 1) / this.length)
        if (first >= end) {
          continue
        }
        const outward = pan < 0 ? -1 : 1
        for (const {samples, side = 0} of tone.render()) {
          // Equal power, and only ever a difference in level between the ears, so nothing cancels out in mono.
          const angle = (1 + clamp(pan + outward * side, -1, 1)) * Math.PI / 4
          const toLeft = gain * Math.cos(angle) * level
          const toRight = gain * Math.sin(angle) * level
          for (let copy = first; copy < end; copy += this.length) {
            const from = Math.max(0, Math.ceil((copy - start) / stride))
            const until = Math.min(count, Math.ceil((copy + samples.length - start) / stride))
            for (let index = from, sample = start + from * stride - copy; index < until; index++, sample += stride) {
              left[index] += samples[sample] * toLeft
              right[index] += samples[sample] * toRight
            }
          }
        }
      }
    }
    return [left, right]
  }

  /** How loud the loop gets in each of `columns` equal stretches, 0–1, to draw its waveform. */
  peaks(levels: Levels<Part>, columns: number) {
    const stride = Math.max(1, Math.floor(this.length / (columns * 96)))
    const [left, right] = this.mix(levels, {
      count: Math.ceil(this.length / stride),
      stride,
    })
    const peaks = new Float32Array(columns)
    for (const [index, element] of left.entries()) {
      const column = Math.floor(index * stride * columns / this.length)
      peaks[column] = Math.max(peaks[column], Math.abs(element), Math.abs(right[index]))
    }
    return peaks
  }

  /** Renders every note heard at `levels` ahead, a few milliseconds at a time, giving the page a turn in between, so nothing stutters. */
  async prepare(levels: Levels<Part>, {signal}: PrepareOptions = {}) {
    signal?.throwIfAborted()
    let since = performance.now()
    for (const part of this.heard(levels)) {
      for (const {tone} of this.score(part)) {
        if (tone.ready) {
          continue
        }
        if (performance.now() - since > turn) {
          await yieldTurn()
          signal?.throwIfAborted()
          since = performance.now()
        }
        tone.render()
      }
    }
  }

  /** Another take of the same loop, by default a random one. */
  reroll(seed: StableSeed = getSeed()) {
    return new SoundLoop({
      ...this.options,
      seed,
    })
  }

  /** The whole loop as a stereo buffer of `context`, for a source with `loop` set. */
  toBuffer(context: BaseAudioContext, levels: Levels<Part>) {
    const buffer = context.createBuffer(2, this.length, this.sampleRate)
    for (const [index, channel] of this.mix(levels).entries()) {
      buffer.getChannelData(index).set(channel)
    }
    return buffer
  }

  private heard(levels: Levels<Part>) {
    return this.parts.filter(part => levels[part])
  }

  /** The notes of `part`, laid out once it is first turned up. Its rolls are its own, so no part ever changes what another one plays. */
  private score(part: Part) {
    let notes = this.scores.get(part)
    if (!notes) {
      const stage = new Stage({
        chords: this.chords,
        duration: this.duration,
        length: this.length,
        part,
        random: this.random,
        root: this.root,
        sampleRate: this.sampleRate,
      })
      this.options.instruments[part](stage)
      notes = stage.notes
      this.scores.set(part, notes)
    }
    return notes
  }
}
