import type {Reverberation} from '#src/lib/audio/transformers/reverberation.ts'

import {hertz} from '#src/lib/audio/pitch.ts'
import {inRoom} from '#src/lib/audio/transformers/reverberation.ts'

import PulsedAmbience from '../base/PulsedAmbience.ts'

/** beats per minute, a bossa nova nobody dances to */
const tempo = 126
/** seconds per sixteenth note, the pulse */
const sixteenth = 60 / tempo / 4
/** sixteenths per bar */
const bar = 16
/** the chords by their MIDI notes: the bass and its fifth, and the four notes the electric piano lays over them, each without its root, which the bass has */
const chords = {
  D: {
    bass: [38, 45],
    notes: [61, 64, 66, 69],
  },
  Em: {
    bass: [40, 47],
    notes: [62, 66, 67, 71],
  },
  A: {
    bass: [45, 40],
    notes: [61, 66, 67, 71],
  },
  Fsm: {
    bass: [42, 49],
    notes: [61, 64, 66, 69],
  },
  B: {
    bass: [47, 42],
    notes: [60, 63, 66, 69],
  },
} satisfies Record<string, {
  bass: readonly [root: number, fifth: number]
  notes: ReadonlyArray<number>
}>
/** the eight bars the tune goes round in: D major ninth, E minor ninth and A thirteenth, then the same by way of F sharp minor and B seventh */
const form: ReadonlyArray<keyof typeof chords> = ['D', 'D', 'Em', 'A', 'Fsm', 'B', 'Em', 'A']
/** the sixteenths of every two bars on which the piano lays its chord and the rim of the snare clicks, the bossa’s own rhythm */
const clave = new Set([0, 6, 12, 20, 26])
/** the sixteenths of every bar on which the bass plays: the root, the root again ahead of the third beat’s fifth, and the fifth again ahead of the next bar */
const bassLine: ReadonlyArray<readonly [sixteenth: number, degree: 0 | 1, sixteenths: number]> = [[0, 0, 5], [6, 0, 2], [8, 1, 5], [14, 1, 2]]
/** a lick of the vibraphone over two bars: on which sixteenth each note falls, which MIDI note it is and how many sixteenths it rings */
type Lick = ReadonlyArray<readonly [sixteenth: number, note: number, sixteenths: number]>

/** the vibraphone’s licks for each two bars of the tune, two to pick from, all in D major pentatonic and none resting on a note that rubs against the chord under it, like the D over A thirteenth’s C sharp */
const licks: ReadonlyArray<readonly [Lick, Lick]> = [
  [
    [[2, 78, 2], [4, 81, 2], [6, 83, 4], [12, 81, 2], [14, 78, 6], [22, 76, 2], [24, 74, 8]],
    [[0, 86, 3], [3, 83, 3], [6, 81, 2], [8, 78, 4], [14, 76, 2], [16, 78, 6], [24, 74, 6]],
  ],
  [
    [[4, 74, 2], [6, 76, 2], [8, 78, 2], [10, 81, 6], [18, 83, 2], [20, 81, 2], [22, 78, 2], [24, 76, 8]],
    [[2, 81, 4], [8, 83, 2], [10, 86, 6], [18, 83, 2], [20, 81, 4], [26, 78, 6]],
  ],
  [
    [[0, 81, 4], [6, 78, 2], [8, 76, 4], [14, 78, 2], [16, 83, 6], [24, 81, 2], [26, 78, 6]],
    [[4, 76, 2], [6, 78, 2], [8, 81, 6], [16, 78, 2], [18, 81, 2], [20, 83, 4], [26, 81, 6]],
  ],
  [
    [[0, 83, 3], [3, 81, 3], [6, 78, 4], [12, 76, 4], [18, 78, 2], [20, 81, 2], [22, 83, 2], [24, 81, 8]],
    [[2, 76, 2], [4, 78, 2], [6, 83, 6], [16, 81, 4], [22, 78, 2], [24, 76, 8]],
  ],
]
/** the share of the tune’s two-bar spans the vibraphone plays over */
const playing = 0.6
/** a small, dry lounge, so the band sits behind the Hallway instead of in it */
const lounge: Reverberation = {
  decay: 1.1,
  predelay: 0.012,
  brightness: [5000, 1800],
  early: [[0.011, 0.3], [0.023, 0.2]],
  wet: 0.25,
}

/** The Hallway’s elevator bossa: the music of a hotel lobby that takes itself seriously, an electric piano laying ninth chords on a bossa nova’s rhythm, a bass walking between root and fifth, a shaker, the rim of a snare and a soft kick, and a vibraphone playing a lick over them more often than not. */
export default class ElevatorBossaAmbience extends PulsedAmbience {
  /** the lick the vibraphone plays over the two bars going on, if it plays */
  private lick?: Lick

  constructor() {
    super({
      id: 'mood-hallway',
      title: 'Elevator bossa',
      gain: 0.4,
    })
  }

  protected override get stepLength() {
    return sixteenth
  }

  protected override pulse(time: number, index: number) {
    const beat = index % bar
    const barIndex = Math.floor(index / bar)
    const span = index % (2 * bar)
    const chord = chords[form[barIndex % form.length]]
    if (span === 0) {
      this.lick = Math.random() < playing ? licks[Math.floor(barIndex / 2) % licks.length][Math.random() < 0.5 ? 0 : 1] : undefined
    }
    this.drum(time, beat, span)
    for (const [at, degree, sixteenths] of bassLine) {
      if (at === beat) {
        this.swell(time, sixteenths * sixteenth, 0.022, hertz(chord.bass[degree]), {
          attack: 0.008,
          release: 0.06,
          type: 'triangle',
        })
      }
    }
    if (clave.has(span)) {
      for (const [finger, note] of chord.notes.entries()) {
        this.key(time + finger * 0.006, note)
      }
    }
    for (const [at, note, sixteenths] of this.lick ?? []) {
      if (at === span) {
        this.bar(time, note, sixteenths * sixteenth)
      }
    }
  }

  protected override route(level: GainNode, context: BaseAudioContext) {
    return inRoom(level, context, lounge)
  }

  /** A bar of the vibraphone: its tone ringing on and the overtone two octaves up that a struck bar has, which dies away first. */
  private bar(time: number, note: number, duration: number) {
    const frequency = hertz(note)
    this.chirp(time, 1.2 + duration * 2, 0.007, frequency)
    this.chirp(time, 0.4, 0.001, frequency * 4)
  }

  /** The drums of a sixteenth: a shaker on every eighth, louder between the beats, a soft kick with the bass and the rim of the snare on the bossa’s rhythm. */
  private drum(time: number, beat: number, span: number) {
    if (beat % 2 === 0) {
      this.burst(time, 0.05, beat % 4 ? 0.004 : 0.0022, 7000, 1.2, 0.012)
    }
    if (beat % 8 === 0) {
      this.chirp(time, 0.1, 0.02, 95, 50)
    }
    if (clave.has(span)) {
      this.burst(time, 0.012, 0.01, 1900, 6)
      this.chirp(time, 0.02, 0.004, 820)
    }
  }

  /** A key of the electric piano: its tone, its octave and the bell of the tine, which dies away at once. */
  private key(time: number, note: number) {
    const frequency = hertz(note)
    this.chirp(time, 1.1, 0.0035, frequency)
    this.chirp(time, 0.35, 0.0007, frequency * 2)
    this.chirp(time, 0.08, 0.0005, frequency * 7)
  }
}
