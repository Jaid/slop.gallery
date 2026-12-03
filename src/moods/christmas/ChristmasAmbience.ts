import type {NoiseBed, Range, ToneBed} from 'ambience-emitter'

import {AmbienceLoop} from 'ambience-emitter'

/** a fire crackling low in the hearth: a soft breathing roar and the draw of the chimney. A single band-pass falls off only 6 dB per octave and lets the white noise through as hiss, so each one is cascaded. */
const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'lowpass',
    frequency: 200,
    stages: 3,
    volume: 0.04,
    sway: [0.4, 0.5],
  },
  {
    filter: 'bandpass',
    frequency: 480,
    q: 0.9,
    stages: 2,
    volume: 0.004,
    sway: [0.3, 0.8],
    drift: [0.2, 400],
  },
]
/** a warm hum under it all, a major third, like a room full of people far off */
const tones: ReadonlyArray<ToneBed> = [
  {
    frequency: 130.8,
    beat: 0.12,
    volume: 0.004,
    sway: [0.06, 0.6],
  },
  {
    frequency: 164.8,
    beat: 0.17,
    volume: 0.0025,
    sway: [0.08, 0.7],
  },
]
/** the fire’s crackles, clusters of fine ticks like resin cells bursting one after another */
const crackles = {
  rate: 1.8,
  count: [1, 4] as Range,
  gap: 0.04,
  frequency: [2200, 6500] as Range,
  duration: [0.0015, 0.006] as Range,
  volume: [0.01, 0.05] as Range,
}
/** a sleigh passing far off outside now and then: its bells jingling in a rhythm, swelling as it comes and fading as it goes */
const sleigh = {
  rate: 1 / 26,
  /** seconds it is heard for */
  duration: [4, 6] as Range,
  /** jingles a second, about a trot */
  pace: [3.4, 4.2] as Range,
  /** the bells’ own pitches, a little out of tune with each other, and the inharmonic partial of each */
  bells: [2350, 2790, 3130, 3520],
  partial: 2.76,
  volume: 0.006,
}
/** a music box somewhere playing a phrase of a carol, “Silent Night” in C, by its notes in hertz and their lengths in beats */
const carol = {
  rate: 1 / 40,
  beat: 0.42,
  phrases: [
    [[392, 1.5], [440, 0.5], [392, 1], [329.6, 3]],
    [[587.3, 2], [587.3, 1], [493.9, 3]],
    [[523.3, 2], [523.3, 1], [392, 3]],
    [[440, 2], [440, 1], [523.3, 1.5], [493.9, 0.5], [440, 1], [392, 1.5], [440, 0.5], [392, 1], [329.6, 3]],
  ] as ReadonlyArray<ReadonlyArray<readonly [frequency: number, beats: number]>>,
  volume: 0.007,
}

/** The Christmas Orb’s Christmas Eve: a fire crackling low in the hearth, a sleigh jingling past far off outside now and then and a music box playing a phrase of “Silent Night” somewhere in the house. */
export default class ChristmasAmbience extends AmbienceLoop {
  constructor() {
    super({
      id: 'mood-christmas',
      title: 'Christmas Eve',
      gain: 0.4,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override get tones() {
    return tones
  }

  protected override schedule(from: number, until: number) {
    for (const time of this.scatter(crackles.rate, from, until)) {
      const count = Math.round(this.vary(crackles.count))
      let at = time
      for (let index = 0; index < count; index++) {
        this.burst(at, this.vary(crackles.duration), this.vary(crackles.volume), this.vary(crackles.frequency), 1.2)
        at += -Math.log(1 - Math.random()) * crackles.gap
      }
    }
    for (const time of this.scatter(sleigh.rate, from, until)) {
      this.jingle(time)
    }
    for (const time of this.scatter(carol.rate, from, until)) {
      this.playPhrase(time)
    }
  }

  /** A sleigh’s bells jingling past: each jingle a few bells struck at once, the sleigh swelling in and fading away. */
  private jingle(time: number) {
    const duration = this.vary(sleigh.duration)
    const pace = this.vary(sleigh.pace)
    const jingles = Math.floor(duration * pace)
    for (let index = 0; index < jingles; index++) {
      const progress = index / jingles
      const swell = Math.sin(progress * Math.PI) ** 1.5
      // The bells shake a little out of step with the horse’s trot.
      const at = time + index / pace + (Math.random() - 0.5) * 0.04
      for (const bell of sleigh.bells) {
        if (!(Math.random() < 0.55)) {
          continue
        }
        const pitch = bell * (1 + (Math.random() - 0.5) * 0.01)
        const volume = sleigh.volume * swell * (0.6 + Math.random() * 0.4)
        this.chirp(at, 0.35, volume, pitch)
        this.chirp(at, 0.12, volume * 0.35, pitch * sleigh.partial)
      }
    }
  }

  /** A phrase of the carol on the music box, each tine ringing with a quieter, inharmonic partial that dies away first. */
  private playPhrase(time: number) {
    const phrase = carol.phrases[Math.floor(Math.random() * carol.phrases.length)]
    let at = time
    for (const [frequency, beats] of phrase) {
      this.chirp(at, 1.6, carol.volume, frequency * 2)
      this.chirp(at, 0.45, carol.volume * 0.25, frequency * 2 * 2.76)
      at += beats * carol.beat
    }
  }
}
