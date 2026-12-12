import type {NoiseBed} from 'ambience-emitter'

import {hertz} from '#src/lib/audio/pitch.ts'

import PulsedAmbience from '../base/PulsedAmbience.ts'
import consoleOutput from './consoleOutput.ts'

/** beats per minute, slow enough to rest by */
const tempo = 66
/** seconds per eighth note, the pulse the arpeggio runs on */
const eighth = 60 / tempo / 2
/** eighths per bar */
const bar = 8
/** the hiss of samples squeezed onto a disc */
const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'highpass',
    frequency: 4000,
    stages: 2,
    volume: 0.0008,
  },
]
/** the four bars the tune goes round in, A minor with its ninth, F major seventh, D minor ninth and E suspended into E major, as MIDI notes: the bass, the arpeggio’s eight notes and the chord held under them */
const bars: ReadonlyArray<{
  arpeggio: ReadonlyArray<number>
  bass: number
  pad: ReadonlyArray<number>
}> = [
  {
    bass: 45,
    arpeggio: [57, 64, 71, 72, 76, 72, 71, 64],
    pad: [69, 72, 76],
  },
  {
    bass: 41,
    arpeggio: [53, 60, 64, 69, 72, 69, 64, 60],
    pad: [69, 72, 76],
  },
  {
    bass: 38,
    arpeggio: [50, 57, 64, 65, 69, 65, 64, 57],
    pad: [65, 69, 76],
  },
  {
    bass: 40,
    arpeggio: [52, 59, 64, 69, 71, 68, 64, 59],
    // Without its third, which the arpeggio only resolves to.
    pad: [64, 71, 76],
  },
]
/** the melodies sung over every other round, one bar after the other: on which eighth each note falls, which note it is and how many eighths it holds */
const melodies: ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly [eighth: number, note: number, eighths: number]>>> = [
  [
    [[0, 76, 4], [4, 74, 2], [6, 72, 2]],
    [[0, 69, 6], [6, 72, 2]],
    [[0, 77, 4], [4, 76, 2], [6, 74, 2]],
    [[0, 76, 8]],
  ],
  [
    [[0, 81, 3], [3, 79, 1], [4, 76, 4]],
    [[0, 77, 2], [2, 76, 2], [4, 72, 4]],
    [[0, 74, 3], [3, 76, 1], [4, 77, 2], [6, 81, 2]],
    [[0, 83, 4], [4, 80, 4]],
  ],
]

/** The Millennium Orb’s save room: the one room where nothing can happen, an arpeggio of glassy keys going round four chords in a minor key over a held bass and a soft chord, a slow melody sung over every other round, all in the dull, close hall of a console’s sound chip. */
export default class SaveRoomAmbience extends PulsedAmbience {
  constructor() {
    super({
      id: 'mood-millennium',
      title: 'Save room',
      gain: 0.4,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override get stepLength() {
    return eighth
  }

  protected override pulse(time: number, index: number) {
    const beat = index % bar
    const round = Math.floor(index / (bar * bars.length))
    const position = Math.floor(index / bar) % bars.length
    const {arpeggio, bass, pad} = bars[position]
    if (beat === 0) {
      this.swell(time, bar * eighth * 0.98, 0.02, hertz(bass), {attack: 0.05})
      for (const note of pad) {
        this.swell(time, bar * eighth * 1.05, 0.0035, hertz(note), {
          attack: 1.2,
          type: 'triangle',
        })
      }
    }
    this.key(time, arpeggio[beat])
    // The first round leaves the tune to the keys alone, then the melodies take turns with a round of rest between them.
    if (round % 2 === 0) {
      return
    }
    for (const [at, note, eighths] of melodies[Math.floor(round / 2) % melodies.length][position]) {
      if (at === beat) {
        this.sing(time, note, eighths * eighth)
      }
    }
  }

  protected override route(level: GainNode, context: BaseAudioContext) {
    return consoleOutput(level, context)
  }

  /** A glassy key: its tone and two overtones that die away sooner. */
  private key(time: number, note: number) {
    const frequency = hertz(note)
    this.chirp(time, 1.8, 0.011, frequency)
    this.chirp(time, 0.6, 0.003, frequency * 2)
    this.chirp(time, 0.15, 0.001, frequency * 4)
  }

  /** A note of the melody: a pure voice held for its length, wavering a little. */
  private sing(time: number, note: number, duration: number) {
    const frequency = hertz(note)
    this.swell(time, duration, 0.006, frequency, {
      attack: 0.08,
      release: 0.25,
      vibrato: [5, frequency * 0.004],
    })
    this.swell(time, duration, 0.001, frequency * 2, {
      attack: 0.1,
      release: 0.25,
    })
  }
}
