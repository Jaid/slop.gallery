import type {RingingBody} from '../ringing.ts'
import type {Chord} from './harmony.ts'
import type {Section} from './section.ts'
import type {ToneLayer, ToneLevel} from './Tone.ts'
import type StableRandom from 'stable-random'

import {ring} from '../ringing.ts'
import tune from '../tune.ts'
import renderSection from './section.ts'
import Tone, {doubleRate, levelLayers} from './Tone.ts'

/** plays one part of a loop by placing notes on its stage */
export type Instrument = (stage: Stage) => void
/** a tone sounding somewhere on the circle */
export type Note = {
  /** the sample it begins at, which may be before the loop’s first or after its last, as everything goes round */
  at: number
  gain: number
  pan: number
  tone: Tone
}
export type PlaceOptions = {
  gain?: number
  /** where between the ears the note sounds, from −1 (left) to 1 (right) */
  pan?: number
}
export type ScatterOptions = {
  /** how many notes even the shortest loop has, 2 by default */
  least?: number
  /** loops shorter than this many seconds are quieter, as their notes overlap themselves; 6 by default */
  settle?: number
}
type StageOptions = {
  chords: ReadonlyArray<Chord>
  duration: number
  length: number
  part: string
  random: StableRandom
  root: number
  sampleRate: number
}

/** What an instrument plays on: the time and the harmony all parts of a loop share, rolls of its own and the means to make tones. Laying out the notes renders none of them yet. */
export default class Stage {
  /** seconds the loop lasts */
  readonly duration: number
  /** the exact number of samples the loop lasts, which may be another than its {@link duration} makes: a tone that never stops has to have just as many, placed once at any time */
  readonly length: number
  readonly notes: Array<Note> = []
  /** the rolls of the whole loop: a child of it gives an instrument its own */
  readonly random: StableRandom
  /** the hertz of the note all chords are built on */
  readonly root: number
  readonly sampleRate: number
  private readonly chords: ReadonlyArray<Chord>
  private readonly part: string

  constructor({chords, duration, length, part, random, root, sampleRate}: StageOptions) {
    this.chords = chords
    this.duration = duration
    this.length = length
    this.part = part
    this.random = random
    this.root = root
    this.sampleRate = sampleRate
  }

  /** The chord at `time` seconds, as ratios to the {@link root}. */
  chord(time: number) {
    return this.chords[Math.floor((time / this.duration % 1 + 1) % 1 * this.chords.length)]
  }

  /** Lets `tone` sound from `time` seconds on. A note near the end rings on over the beginning. */
  place(tone: Tone, time: number, {gain = 1, pan = 0}: PlaceOptions = {}) {
    this.notes.push({
      at: Math.round(time * this.length / this.duration),
      gain,
      pan,
      tone,
    })
  }

  /** Calls `play` for a note about every `spacing` seconds, each a little early or late, with rolls of its own, its time, how loud it should be and its index. The same number of notes always fills the whole circle, so there is no gap anywhere, also not at the seam. */
  scatter(spacing: number, play: (random: StableRandom, time: number, gain: number, index: number) => void, {least = 2, settle = 6}: ScatterOptions = {}) {
    const {duration} = this
    const random = this.random.makeChild(this.part)
    const phase = random.roll()
    const count = Math.max(least, Math.round(duration / spacing))
    // Notes closer together than they are meant to be add up.
    const gain = Math.min(1, Math.sqrt(duration / (count * spacing))) * Math.min(1, Math.sqrt(duration / settle))
    for (let index = 0; index < count; index++) {
      const own = random.makeChild(index)
      const time = (index + phase + own.makeChild('jitter').rollRadius(0.29)) * duration / count
      play(own, time, gain * own.vary(0.91, 0.18), index)
    }
  }

  /** A tone of several players holding a note in unison. `random` makes them who they are. */
  section(section: Section, duration: number, random: StableRandom, level: ToneLevel) {
    return this.tone(duration, () => levelLayers(renderSection(random, this.sampleRate, duration, section), level, this.sampleRate))
  }

  /** A tone of `bodies` struck together, each its own layer, its `pan` telling how far from the note it sits instead of where between the ears, see `ToneLayer`. It is rendered at half the rate, which is plenty for modes below 6 kHz. */
  strike(bodies: ReadonlyArray<RingingBody>, duration: number, level: ToneLevel) {
    const rate = this.sampleRate / 2
    return this.tone(duration, () => levelLayers(bodies.map(({pan, ...body}, index) => ({
      // Struck one sample in, so the tone begins with silence.
      samples: doubleRate(ring(rate, [body], [[1.5 / rate, 0, 1]], {
        duration,
        seed: `${this.part}:${index}:${this.random.makeChild([this.part, 'click']).roll()}`,
      })[0]),
      side: pan,
    })), level, this.sampleRate))
  }

  /** A tone of any making, lasting `duration` seconds. `render` is called once, when it is first heard or prepared, and holds up the page until it is done. */
  tone(duration: number, render: () => ReadonlyArray<ToneLayer>) {
    return new Tone(Math.ceil(duration * this.sampleRate), render)
  }

  /** The frequency nearest to `frequency` that goes through whole cycles in the loop. In a loop shorter than its notes, one of any other cancels out with itself coming round again, more or less from take to take. */
  tune(frequency: number) {
    return tune(frequency, this.length, this.sampleRate)
  }
}
