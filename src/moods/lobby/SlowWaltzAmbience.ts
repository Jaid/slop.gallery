import type {Reverberation} from '#src/lib/audio/transformers/reverberation.ts'

import {hertz} from '#src/lib/audio/pitch.ts'
import {inRoom} from '#src/lib/audio/transformers/reverberation.ts'

import PulsedAmbience from '../base/PulsedAmbience.ts'

/** beats per minute, slow and in no hurry */
const tempo = 66
/** seconds per beat, the pulse */
const beat = 60 / tempo
/** beats per bar */
const bar = 3
/** the chords by their MIDI notes: the bass and the three notes laid over it */
const chords = {
  G: {
    bass: 43,
    notes: [59, 62, 66],
  },
  D: {
    bass: 38,
    notes: [57, 61, 66],
  },
  Em: {
    bass: 40,
    notes: [59, 62, 66],
  },
  A: {
    bass: 45,
    notes: [55, 62, 64],
  },
  Bm: {
    bass: 47,
    notes: [57, 62, 66],
  },
} satisfies Record<string, {
  bass: number
  notes: ReadonlyArray<number>
}>
/** the sixteen bars the waltz goes round in: G and D major sevenths taking turns, then a turn through E minor, A and B minor back home to D */
const form: ReadonlyArray<keyof typeof chords> = ['G', 'D', 'G', 'D', 'G', 'D', 'G', 'D', 'Em', 'A', 'D', 'Bm', 'Em', 'A', 'D', 'D']
/** the melody, one bar after the other: on which beat each note falls, which MIDI note it is and how many beats it holds */
const melody: ReadonlyArray<ReadonlyArray<readonly [beat: number, note: number, beats: number]>> = [
  [],
  [],
  [[1, 81, 1], [2, 79, 1]],
  [[0, 78, 3]],
  [[0, 76, 1], [1, 78, 1], [2, 74, 1]],
  [[0, 73, 3]],
  [[0, 71, 2], [2, 74, 1]],
  [[0, 69, 3]],
  [[0, 79, 2], [2, 78, 1]],
  [[0, 76, 2], [2, 74, 1]],
  [[0, 78, 3]],
  [[1, 74, 1], [2, 76, 1]],
  [[0, 78, 1], [1, 79, 1], [2, 83, 1]],
  [[0, 81, 3]],
  [[0, 78, 2], [2, 76, 1]],
  [[0, 74, 3]],
]
/** the vault the piano stands in, longer and softer than the Lobby answers the world */
const vault: Reverberation = {
  decay: 3,
  predelay: 0.03,
  brightness: [6500, 2000],
  early: [[0.019, 0.3], [0.037, 0.2]],
  wet: 0.35,
}

/** The Lobby’s slow waltz: a piano with the lid down somewhere under the glass vault, a bass note on the one and a chord on the two of every bar, major sevenths taking turns without going anywhere, and over them a melody of few notes that mostly sinks, leaving the first half of every other round to the chords alone. */
export default class SlowWaltzAmbience extends PulsedAmbience {
  constructor() {
    super({
      id: 'mood-lobby',
      title: 'Slow waltz',
      gain: 0.45,
    })
  }

  protected override get stepLength() {
    return beat
  }

  protected override pulse(time: number, index: number) {
    const count = index % bar
    const barIndex = Math.floor(index / bar) % form.length
    const round = Math.floor(index / (bar * form.length))
    const {bass, notes} = chords[form[barIndex]]
    if (count === 0) {
      this.key(time, bass, 0.013, 3.2)
    }
    if (count === 1) {
      for (const [finger, note] of notes.entries()) {
        // Rolled a little, from the bottom up.
        this.key(time + finger * 0.018, note, 0.0045, 2.4)
      }
    }
    if (round % 2 === 1 && barIndex < form.length / 2) {
      return
    }
    for (const [at, note, beats] of melody[barIndex]) {
      if (at === count) {
        // Never quite on the beat, like a hand that sings.
        this.key(time + Math.random() * 0.02, note, 0.009 * this.vary([0.85, 1.1]), 1.6 + beats * beat)
      }
    }
  }

  protected override route(level: GainNode, context: BaseAudioContext) {
    return inRoom(level, context, vault)
  }

  /** A key struck softly: its tone, and two overtones that die away sooner the higher they are. */
  private key(time: number, note: number, volume: number, duration: number) {
    const frequency = hertz(note)
    this.chirp(time, duration, volume, frequency)
    this.chirp(time, duration * 0.45, volume * 0.3, frequency * 2)
    this.chirp(time, duration * 0.2, volume * 0.1, frequency * 3)
  }
}
