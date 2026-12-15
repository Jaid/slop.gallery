import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import {offsetPosition} from '../lib/partySite.ts'
import {bulbBehind, bulbCount, dissolution, dissolveHeight, headDistance, jingleBellsTune, lightsTiming, pathLength, pathPoint, quarter, songStart, stringPoint, treeSpin} from './flights.ts'

/** the pitches of the sleigh bells, a little out of tune with each other as real ones are, and the inharmonic partial each rings with */
const bells = [2350, 2790, 3130, 3520, 4180]
const partial = 2.76
/** the C major arpeggio the celesta runs up as the star winds the string round the tree, in hertz */
const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093]
/** the C major pentatonic scale the tinkles climb as the tree dissolves from its foot up, over two octaves, in hertz */
const pentatonic = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02, 3135.96, 3520, 4186.01]
/** how many bulbs apart the bulbs lie that tinkle as they burst */
const tinkleEvery = 5
/** the partials of a celesta’s note, as multiples of its pitch and their share of its volume: a sine-like hammered bar with a faint bright tine */
const celesta = [[1, 1], [2, 0.18], [3.98, 0.06]] as const
/** the chords played low and soft under the tune, each with the beat it sets in on and how many it lasts: C major, opening up to E on the long last note, and once more as the star bursts and the tune comes home */
const chords: ReadonlyArray<readonly [beat: number, beats: number, frequencies: ReadonlyArray<number>]> = [
  [0, 8, [130.81, 196, 261.63]],
  [8, 4, [130.81, 196, 261.63]],
  [12, 4, [130.81, 196, 329.63]],
  [16, 3, [130.81, 196, 261.63]],
]

export const room = {
  brightness: 0.7,
  decay: 0.55,
  length: 1.8,
  wet: 0.32,
}

/**
 * The sound of a string of fairy lights winding itself up into a Christmas tree out of `site`: a pop as the star bursts out, a glissando up a celesta while it winds the string round, then the chorus of “Jingle Bells” on the celesta, heard from where the star is, over soft chords, with sleigh bells shaken on every beat and a shimmer as the star crowns the tree; as it dissolves, tinkles climbing with it from bulb to bulb over a rising shimmer, and as the star bursts, the tune coming home to C with a ring of bells and a last shake of the sleigh bells, all in a warm, roomy hall.
 * Its notes fall on the same beats the bulbs chase their colors on. It cleans up after itself once it has rung out.
 */
export default function playJingleBells(output: AudioOutput, site: PartySite) {
  const sound = new EffectSound(output, site.center, room)
  const {now} = sound
  const floor = site.floor - site.center[1]
  const [, crowned] = lightsTiming.winding
  const [dissolving, burst] = lightsTiming.dissolving
  /** where the star is `seconds` after the burst */
  const starAt = (seconds: number) => offsetPosition(site, stringPoint(headDistance(seconds), treeSpin(seconds), floor))
  /** A celesta’s note at `at`, ringing for `length` seconds, heard from `panner` and fed a little into the hall. */
  const strike = (at: number, frequency: number, length: number, volume: number, panner?: AudioNode) => {
    for (const [multiple, share] of celesta) {
      sound.tone(at, length / Math.sqrt(multiple), {
        frequency: frequency * multiple,
        volume: volume * share,
        attack: 0.003,
      }, panner)
    }
    if (panner) {
      sound.tone(at, length * 0.6, {
        frequency,
        volume: volume * 0.3,
        attack: 0.004,
      })
    }
  }
  /** A pop like a cork’s at `at`, heard from `panner`. */
  const pop = (at: number, volume: number, panner?: AudioNode) => {
    sound.hiss(at, 0.07, {
      filter: {
        type: 'bandpass',
        frequency: 1800,
        end: 700,
        q: 1.3,
      },
      volume,
      attack: 0.002,
    }, panner)
    sound.tone(at, 0.09, {
      frequency: 520,
      end: 180,
      volume: volume * 0.6,
      attack: 0.002,
    }, panner)
  }
  pop(now, 0.08)
  // A run up a C major arpeggio on the celesta while the star winds the string round the tree, soft under the tune, which it is in harmony with, heard from where the star is.
  for (const [index, frequency] of arpeggio.entries()) {
    const at = 0.05 + index / arpeggio.length * (crowned - 0.15)
    strike(now + at, frequency, 0.5, 0.007 + index * 0.0006, sound.pannerAt(starAt(at)))
  }
  // A shimmer as the star crowns the tree: a high bell chord and a swell of bells.
  for (const [index, frequency] of [1567.98, 2093, 2637.02, 3135.96].entries()) {
    sound.tone(now + crowned + index * 0.012, 1.4, {
      frequency,
      volume: 0.011,
      attack: 0.004,
    }, sound.pannerAt(starAt(crowned)))
  }
  sound.hiss(now + crowned - 0.15, 0.9, {
    filter: {
      type: 'highpass',
      frequency: 6000,
      end: 9000,
      q: 0.6,
    },
    volume: 0.012,
    attack: 0.15,
  })
  // The chorus on the celesta, heard from where the star is.
  for (const {at, frequency, length} of jingleBellsTune) {
    strike(now + at, frequency, Math.max(0.45, length * 1.6), 0.03, sound.pannerAt(starAt(at)))
  }
  for (const [beat, beats, frequencies] of chords) {
    const at = now + songStart + beat * quarter
    for (const frequency of frequencies) {
      sound.tone(at, beats * quarter + 0.3, {
        frequency,
        type: 'triangle',
        volume: 0.009,
        attack: 0.02,
        hold: beats * quarter * 0.6,
      })
    }
  }
  // Sleigh bells shaken on every beat, harder on the first of each bar, through the whole chorus and once more as the star bursts.
  for (let beat = 0; beat <= 16; beat++) {
    const at = now + songStart + beat * quarter
    const accent = beat % 4 === 0 ? 1 : 0.65
    for (const [index, bell] of bells.entries()) {
      if ((beat * 3 + index * 2) % 5 >= 3) {
        continue
      }
      const pitch = bell * (1 + ((beat + index) % 3 - 1) * 0.004)
      const volume = 0.012 * accent * (0.75 + (index * 0.17 + beat * 0.29) % 0.25)
      for (const jingle of [0, 0.03]) {
        sound.tone(at + jingle + index * 0.004, 0.22, {
          frequency: pitch,
          volume: volume * (jingle ? 0.6 : 1),
          attack: 0.002,
        })
        sound.tone(at + jingle + index * 0.004, 0.08, {
          frequency: pitch * partial,
          volume: volume * 0.3,
          attack: 0.001,
        })
      }
    }
  }
  // The tree dissolving from its foot up: a tinkle up the pentatonic scale for every few bulbs as they burst, the higher the higher they hang, heard from where they are, over a shimmer rising with it.
  for (let bulb = 2; bulb < bulbCount; bulb += tinkleEvery) {
    const along = pathLength - bulbBehind(bulb)
    const at = dissolution(along)
    const step = Math.round(dissolveHeight(pathPoint(along)[1]) * (pentatonic.length - 1))
    strike(now + at, pentatonic[step], 0.45, 0.005, sound.pannerAt(offsetPosition(site, stringPoint(along, treeSpin(at), floor))))
  }
  sound.hiss(now + dissolving, burst - dissolving + 0.25, {
    filter: {
      type: 'bandpass',
      frequency: 2200,
      end: 7500,
      q: 1.1,
    },
    volume: 0.016,
    attack: (burst - dissolving) * 0.9,
  })
  // The star bursting as the long last note ends: the tune comes home to C on the celesta, under a ring of high bells and a spray of glitter.
  const starPanner = sound.pannerAt(starAt(burst))
  strike(now + burst, 523.25, 1.4, 0.03, starPanner)
  strike(now + burst, 1046.5, 1.2, 0.014, starPanner)
  for (const [index, frequency] of [2093, 2637.02, 3135.96, 4186.01].entries()) {
    sound.tone(now + burst + index * 0.012, 1.6, {
      frequency,
      volume: 0.01,
      attack: 0.003,
    }, starPanner)
  }
  sound.hiss(now + burst, 0.7, {
    filter: {
      type: 'highpass',
      frequency: 7000,
      end: 11_000,
      q: 0.6,
    },
    volume: 0.014,
    attack: 0.01,
  }, starPanner)
  sound.finish(2.5)
}
