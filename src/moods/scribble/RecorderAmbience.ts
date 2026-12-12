import type {NoiseBed, Range} from 'ambience-emitter'

import {AmbienceLoop} from 'ambience-emitter'

import {detuned, hertz} from '#src/lib/audio/pitch.ts'

/** the hush of a room where somebody practices, cascaded so no white hiss escapes */
const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'bandpass',
    frequency: 260,
    q: 0.8,
    stages: 3,
    volume: 0.035,
    sway: [0.1, 0.5],
    drift: [0.05, 350],
  },
]
/** “Ode to Joy” in C as a beginner’s book has it, by its MIDI notes and how many beats each holds */
const tune: ReadonlyArray<readonly [note: number, beats: number]> = [
  [76, 1],
  [76, 1],
  [77, 1],
  [79, 1],
  [79, 1],
  [77, 1],
  [76, 1],
  [74, 1],
  [72, 1],
  [72, 1],
  [74, 1],
  [76, 1],
  [76, 1.5],
  [74, 0.5],
  [74, 2],
  [76, 1],
  [76, 1],
  [77, 1],
  [79, 1],
  [79, 1],
  [77, 1],
  [76, 1],
  [74, 1],
  [72, 1],
  [72, 1],
  [74, 1],
  [76, 1],
  [74, 1.5],
  [72, 0.5],
  [72, 2],
]
/** the notes a bar of the tune begins with, which the player goes back to after a squeak */
const bars = [0, 4, 8, 12, 15, 19, 23, 27]
/** the notes a line of the tune ends with, after which the player takes a breath */
const lineEnds = new Set([14, 29])
/** how the player plays */
const playing = {
  /** beats per minute, picked anew for every time through the tune */
  tempo: [80, 96] as Range,
  /** how far off the pitch a note lands, in cents: mostly flat, as a recorder blown timidly is */
  cents: [-40, 16] as Range,
  /** the chance of a note breaking into a squeak, twice as likely from F up, where the thumb hole is half covered */
  squeak: 0.06,
  /** the chance of the neighboring hole being covered instead, which is corrected at once */
  wrong: 0.05,
  /** the chance of the fingers needing a moment */
  hesitation: 0.08,
  /** seconds of rest between two times through the tune */
  rest: [6, 12] as Range,
  volume: 0.013,
}
/** somebody else drawing with a crayon meanwhile */
const crayon = {
  rate: 1 / 8,
  strokes: [5, 14] as Range,
  /** strokes per second */
  pace: [4, 7] as Range,
  frequency: [1400, 2200] as Range,
  volume: [0.004, 0.008] as Range,
}

/** The Scribble Orb’s recorder lesson: a child practicing “Ode to Joy” on a school recorder, a little flat and never quite in time, hesitating, covering the wrong hole, breaking into a squeak and starting the bar over, taking a breath after every line and a long rest after the last, while somebody else colors something in with a crayon. */
export default class RecorderAmbience extends AmbienceLoop {
  /** seconds per beat of this time through the tune */
  private beat = 60 / playing.tempo[0]
  /** when the next note is due, in the audio context’s time */
  private nextNote = 0
  /** which note of the tune comes next */
  private position = 0

  constructor() {
    super({
      id: 'mood-scribble',
      title: 'Recorder lesson',
      gain: 0.3,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override schedule(from: number, until: number) {
    // A fresh start or timers held back skip the notes that were due meanwhile.
    if (this.nextNote < from) {
      this.nextNote = from
    }
    while (this.nextNote < until) {
      this.nextNote = this.practice(this.nextNote)
    }
    for (const time of this.scatter(crayon.rate, from, until)) {
      const count = Math.round(this.vary(crayon.strokes))
      const frequency = this.vary(crayon.frequency)
      const stroke = 1 / this.vary(crayon.pace)
      for (let index = 0; index < count; index++) {
        this.burst(time + index * stroke, stroke * 0.9, this.vary(crayon.volume), frequency * (index % 2 ? 0.86 : 1), 1, stroke * 0.35)
      }
    }
  }

  /** A note blown for `duration` seconds, `cents` off its pitch: the chiff of the tongue letting the air go, the pipe’s soft tone creeping up as the breath pushes on, its octave and the air hissing through the windway. */
  private blow(time: number, duration: number, note: number, cents = this.vary(playing.cents)) {
    const frequency = detuned(hertz(note), cents)
    this.burst(time, 0.05, 0.004, 3200, 0.7)
    this.swell(time, duration, playing.volume, frequency * 0.985, {
      attack: 0.03,
      endFrequency: frequency,
      release: 0.06,
      type: 'triangle',
      vibrato: [5.5, frequency * 0.003],
    })
    this.swell(time, duration, playing.volume * 0.15, frequency * 2, {
      attack: 0.04,
      release: 0.06,
    })
    this.burst(time, duration, 0.002, frequency * 2.5, 1.5, 0.05)
  }

  /** Plays the next note of the tune at `time`, flaws included, and returns when the one after it is due. */
  private practice(time: number) {
    if (this.position === 0) {
      this.beat = 60 / this.vary(playing.tempo)
    }
    const [note, beats] = tune[this.position]
    const length = beats * this.beat * this.vary([0.94, 1.08])
    let at = time
    if (Math.random() < playing.hesitation) {
      at += this.vary([0.25, 0.6])
    }
    if (Math.random() < playing.squeak * (note >= 77 ? 2 : 1)) {
      // Overblown into the next register, far too sharp, and broken off in fright; then back to where the bar began.
      this.shriek(at, Math.min(length, 0.45) * this.vary([0.6, 1]), note)
      this.position = bars.findLast(start => start <= this.position)!
      return at + length * 0.5 + this.vary([1, 2.2])
    }
    if (Math.random() < playing.wrong) {
      // The hole next to it, noticed and put right.
      const slip = length * 0.35
      this.blow(at, slip, note + (Math.random() < 0.5 ? -2 : 1))
      this.blow(at + slip + 0.06, length - slip, note)
      at += 0.06
    } else {
      this.blow(at, length * 0.92, note)
    }
    at += length
    if (lineEnds.has(this.position)) {
      // A breath, drawn in audibly.
      this.burst(at + 0.05, 0.32, 0.004, 1800, 0.6, 0.24)
      at += 0.5
    }
    this.position++
    if (this.position === tune.length) {
      this.position = 0
      at += this.vary(playing.rest)
    }
    return at
  }

  /** A squeak: the note’s second register breaking out shrill and unsteady. */
  private shriek(time: number, duration: number, note: number) {
    const frequency = detuned(hertz(note + 12), this.vary([30, 90])) * (Math.random() < 0.4 ? 1.5 : 1)
    this.burst(time, 0.06, 0.008, 4200, 0.7)
    this.swell(time, duration, playing.volume * 1.5, frequency, {
      attack: 0.01,
      endFrequency: frequency * this.vary([0.97, 1.06]),
      release: 0.04,
      vibrato: [31, frequency * 0.02],
    })
    this.swell(time, duration, playing.volume * 0.5, frequency * 2.01, {
      attack: 0.01,
      release: 0.04,
    })
  }
}
