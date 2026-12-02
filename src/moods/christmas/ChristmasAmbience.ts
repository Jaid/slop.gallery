import type {ToneBed} from 'ambience-emitter'

import {AmbienceLoop} from 'ambience-emitter'

/** Low pipes sounding an open fifth beneath the music box. */
const tones: ReadonlyArray<ToneBed> = [
  {
    frequency: 196,
    volume: 0.008,
    sway: [0.07, 0.35],
  },
  {
    frequency: 293.66,
    volume: 0.004,
    sway: [0.09, 0.4],
  },
]
/** The pins on one revolution of the cylinder, in eighth notes and semitones above G5. Two phrases in 6/8 answer one another, then rest. */
const pins = [[0, 0], [3, 7], [5, 9], [6, 11], [9, 7], [12, 4], [24, 2], [27, 9], [29, 7], [30, 4], [33, 2], [36, 0]] as const
const beat = 0.24
const revolution = 48 * beat

export default class ChristmasAmbience extends AmbienceLoop {
  constructor() {
    super({
      id: 'mood-christmas',
      title: 'Christmas Eve',
      gain: 0.4,
    })
  }

  protected override get tones() {
    return tones
  }

  protected override schedule(from: number, until: number) {
    // Schedule just the pins crossing the comb in this window. A late timer skips notes instead of catching up in a burst.
    for (let turn = Math.floor(from / revolution); turn * revolution < until; turn++) {
      for (const [at, semitone] of pins) {
        const time = turn * revolution + at * beat
        if (time < from || time >= until) {
          continue
        }
        const hz = 784 * 2 ** (semitone / 12)
        this.chirp(time, 1.45, 0.035, hz)
        this.chirp(time, 0.22, 0.009, hz * 2.71)
      }
    }
  }
}
