import type {NoiseBed, Range} from 'ambience-emitter'

import {hertz} from '#src/lib/audio/pitch.ts'

import PulsedAmbience from '../base/PulsedAmbience.ts'

/** how a spin plays out */
type Outcome = 'jackpot' | 'miss' | 'nearMiss'

/** the machine’s tempo in beats per minute, a eurobeat’s */
const tempo = 156
/** seconds per sixteenth note, the pulse everything falls on */
const sixteenth = 60 / tempo / 4
/** sixteenths per bar */
const bar = 16
/** the sixteenth of a spin on which the siren of a reach sets in, and the one on which the last reel stops it */
const reach = [64, 80] as const
/** the hall around the machine, far quieter than the machine itself */
const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'bandpass',
    frequency: 900,
    q: 0.5,
    stages: 2,
    volume: 0.012,
    sway: [0.25, 0.3],
  },
  {
    filter: 'lowpass',
    frequency: 160,
    stages: 2,
    volume: 0.012,
    sway: [0.2, 0.4],
  },
]
/** D major pentatonic over three octaves from D4, which everything the machine plays is made of, as MIDI notes */
const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90]
/** the tune while the reels spin, one bar after the other: on which sixteenth each note falls and which note of the scale it is */
const riff: ReadonlyArray<ReadonlyArray<readonly [sixteenth: number, degree: number]>> = [
  [[0, 5], [2, 6], [3, 7], [4, 8], [6, 7], [8, 6], [10, 5], [12, 6], [14, 8]],
  [[0, 9], [2, 8], [4, 7], [6, 8], [8, 5], [11, 6], [14, 7]],
  [[0, 8], [1, 9], [2, 10], [4, 9], [6, 8], [8, 7], [10, 8], [12, 6], [14, 5]],
  [[0, 7], [3, 7], [6, 8], [8, 9], [11, 8], [14, 6]],
]
/** the bass note of each bar of the tune, as MIDI notes: D, D, G and A */
const roots = [38, 38, 43, 45]
/** how a spin of each outcome goes: how many bars it takes, on which sixteenth each of its three reels stops and how likely it is */
const outcomes: Record<Outcome, {
  bars: number
  chance: number
  stops: readonly [number, number, number]
}> = {
  miss: {
    bars: 4,
    chance: 0.5,
    stops: [48, 53, 58],
  },
  nearMiss: {
    bars: 6,
    chance: 0.22,
    stops: [48, 56, reach[1]],
  },
  jackpot: {
    bars: 8,
    chance: 0.28,
    stops: [48, 56, reach[1]],
  },
}
/** the symbol each reel stops on, as the note of the scale its bell rings: alike on a jackpot, the last one off on a near miss */
const symbols: Record<Outcome, readonly [number, number, number]> = {
  miss: [8, 6, 5],
  nearMiss: [8, 8, 7],
  jackpot: [8, 8, 8],
}
/** balls showering into the tray after a jackpot, and a few falling all the time */
const coins = {
  rate: 30,
  /** the share of them that fall while nothing is won */
  idle: 0.12,
  frequency: [2600, 5200] as Range,
  volume: [0.003, 0.012] as Range,
}

/** The Pachincore Orb’s fever: a single machine playing spin after spin to a eurobeat of square waves in a pentatonic key, its reels ticking and stopping one by one with a bell each, most spins a miss with two sorry notes, some a reach with a siren and a drum roll, and of those some a jackpot with a run up the scale, a trill and balls showering into the tray. */
export default class FeverAmbience extends PulsedAmbience {
  /** until when balls shower into the tray, in the audio context’s time */
  private showerUntil = 0
  /** the spin going on and the step it began at */
  private spin?: {
    kind: Outcome
    start: number
  }

  constructor() {
    super({
      id: 'mood-pachincore',
      title: 'Fever',
      gain: 0.3,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override get stepLength() {
    return sixteenth
  }

  protected override pulse(time: number, index: number) {
    if (!this.spin || index - this.spin.start >= outcomes[this.spin.kind].bars * bar) {
      this.spin = {
        kind: this.draw(),
        start: index,
      }
    }
    const {kind, start} = this.spin
    const at = index - start
    const beat = at % bar
    const {stops} = outcomes[kind]
    const spinning = stops.filter(stop => at < stop).length
    const reaching = kind !== 'miss' && at >= reach[0] && at < reach[1]
    const over = at >= stops[2]
    this.drum(time, beat, reaching ? (at - reach[0]) / (reach[1] - reach[0]) : undefined)
    // Once the reels stand, the tune holds its breath: only a jackpot plays on.
    if (!over || kind === 'jackpot') {
      this.bass(time, beat, roots[Math.floor(at / bar) % roots.length])
    }
    if (spinning) {
      this.chirp(time, 0.012, 0.004, 2600 + spinning * 400)
    }
    const reel = stops.indexOf(at)
    if (reel !== -1) {
      this.brake(time, scale[symbols[kind][reel]])
    }
    if (reaching) {
      this.wail(time, beat)
    } else if (!over) {
      for (const [sixteenthOfBar, degree] of riff[Math.floor(at / bar) % riff.length]) {
        if (sixteenthOfBar === beat) {
          this.lead(time, scale[degree])
        }
      }
    } else if (kind === 'jackpot') {
      this.celebrate(time, at - stops[2])
    } else {
      this.sorry(time, at - stops[2], kind === 'nearMiss')
    }
  }

  protected override schedule(from: number, until: number) {
    super.schedule(from, until)
    for (const time of this.scatter(coins.rate, from, until)) {
      if (!(time < this.showerUntil || Math.random() < coins.idle)) {
        continue
      }
      const frequency = this.vary(coins.frequency)
      const volume = this.vary(coins.volume) * (time < this.showerUntil ? 1 : 0.4)
      this.chirp(time, 0.09, volume, frequency, frequency * 0.94)
      this.burst(time, 0.005, volume * 0.7, frequency * 1.5, 2)
    }
  }

  /** The bass of a beat: the bar’s root on it and its octave between the beats. */
  private bass(time: number, beat: number, root: number) {
    if (beat % 2) {
      return
    }
    this.swell(time, sixteenth * 1.8, 0.03, hertz(root + (beat % 4 ? 12 : 0)), {
      attack: 0.004,
      type: 'triangle',
    })
  }

  /** A reel stopping: the thunk of its brake and the bell of the symbol it shows. */
  private brake(time: number, note: number) {
    this.burst(time, 0.05, 0.03, 320, 2)
    this.chirp(time, 0.5, 0.012, hertz(note) * 2)
    this.chirp(time, 0.15, 0.004, hertz(note) * 2 * 2.76)
  }

  /** What a jackpot plays from the sixteenth its last reel stopped on: a run up the whole scale, a bar of trilling on its top notes and three short notes and a long one to finish, with balls showering into the tray all the while. */
  private celebrate(time: number, since: number) {
    if (since === 0) {
      this.showerUntil = time + 3 * bar * sixteenth
    }
    if (since < scale.length) {
      this.lead(time, scale[since], 1.3)
    } else if (since >= bar && since < 2 * bar) {
      this.lead(time, scale[since % 2 ? 11 : 12], 1.1)
    } else if ([2 * bar, 2 * bar + 2, 2 * bar + 3].includes(since)) {
      this.lead(time, scale[10], 1.3)
    } else if (since === 2 * bar + 4) {
      this.lead(time, scale[12], 1.3, sixteenth * 10)
    }
  }

  /** How the next spin plays out, by the chances of the outcomes. */
  private draw() {
    let roll = Math.random()
    for (const [kind, {chance}] of Object.entries(outcomes) as Array<[Outcome, {chance: number}]>) {
      roll -= chance
      if (roll < 0) {
        return kind
      }
    }
    return 'miss'
  }

  /** The drums of a sixteenth: a kick on every beat, a clap on the second and fourth and a hat between the beats, or a roll swelling through a reach, by how far it has come (0–1). */
  private drum(time: number, beat: number, reaching?: number) {
    if (beat % 4 === 0) {
      this.chirp(time, 0.11, 0.05, 140, 48)
    }
    if (beat % 4 === 2) {
      this.burst(time, 0.025, 0.008, 9000, 1.2)
    }
    if (reaching !== undefined) {
      this.burst(time, 0.05, 0.006 + reaching * 0.014, 1900, 0.8)
    } else if (beat % 8 === 4) {
      this.burst(time, 0.07, 0.02, 1900, 0.8)
      this.chirp(time, 0.05, 0.01, 240, 180)
    }
  }

  /** A note of the machine’s tune: a square wave cut short. */
  private lead(time: number, note: number, accent = 1, duration = sixteenth * 2.4) {
    this.swell(time, duration, 0.005 * accent, hertz(note), {
      attack: 0.003,
      type: 'square',
    })
  }

  /** What a spin that won nothing plays from the sixteenth its last reel stopped on: two sorry notes, or three falling ones after a reach. */
  private sorry(time: number, since: number, reached: boolean) {
    const fall = reached ? [[2, 4], [5, 2], [8, 0]] : [[2, 2], [4, 0]]
    for (const [index, [sixteenthAfter, degree]] of fall.entries()) {
      if (!(sixteenthAfter === since)) {
        continue
      }
      const last = index === fall.length - 1
      this.swell(time, sixteenth * (last ? 6 : 2.4), 0.005, hertz(scale[degree]), {
        attack: 0.003,
        endFrequency: hertz(scale[degree]) * (last ? 0.94 : 1),
        type: 'square',
      })
    }
  }

  /** The siren of a reach: two tones a fourth apart taking turns every eighth, a semitone higher with every beat. */
  private wail(time: number, beat: number) {
    if (beat % 2) {
      return
    }
    this.swell(time, sixteenth * 2.2, 0.0045, hertz((beat % 4 ? 86 : 81) + Math.floor(beat / 4)), {
      attack: 0.004,
      type: 'sawtooth',
    })
  }
}
