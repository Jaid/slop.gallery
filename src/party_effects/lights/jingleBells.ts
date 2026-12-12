import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import {offsetPosition} from '../lib/partySite.ts'
import {headDistance, jingleBellsTune, lightsTiming, quarter, reeling, songStart, stringPoint, treeSpin} from './flights.ts'

/** the pitches of the sleigh bells, a little out of tune with each other as real ones are, and the inharmonic partial each rings with */
const bells = [2350, 2790, 3130, 3520, 4180]
const partial = 2.76
/** the C major arpeggio the celesta runs up as the star winds the string round the tree and down as it is reeled back in, in hertz */
const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093]
/** the partials of a celesta’s note, as multiples of its pitch and their share of its volume: a sine-like hammered bar with a faint bright tine */
const celesta = [[1, 1], [2, 0.18], [3.98, 0.06]] as const
/** the chord the song’s chords are played on, low and soft under the tune, C, F and G major, each with the beat it sets in on */
const chords: ReadonlyArray<readonly [beat: number, frequencies: ReadonlyArray<number>]> = [
  [0, [130.81, 196, 261.63]],
  [8, [130.81, 196, 261.63]],
  [12, [130.81, 196, 329.63]],
]

/**
 * The sound of a string of fairy lights winding itself up into a Christmas tree out of `site`: a pop as the star bursts out, a glissando up a celesta while it winds the string round, then the chorus of “Jingle Bells” on the celesta, heard from where the star is, over soft chords, with sleigh bells shaken on every beat and a shimmer as the star crowns the tree; as the string is pulled back in, a glissando down and a last pop as the star vanishes, all in a warm, roomy hall.
 * Its notes fall on the same beats the bulbs chase their colors on. It cleans up after itself once it has rung out.
 */
export default function playJingleBells(output: AudioOutput, site: PartySite) {
  const sound = new EffectSound(output, site.center, {
    brightness: 0.7,
    decay: 0.55,
    length: 1.8,
    wet: 0.32,
  })
  const {now} = sound
  const floor = site.floor - site.center[1]
  const [, crowned] = lightsTiming.winding
  const [rewinding, vanished] = lightsTiming.rewinding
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
  for (const [beat, frequencies] of chords) {
    const at = now + songStart + beat * quarter
    const until = beat === 12 ? 16 : chords.find(([next]) => next > beat)![0]
    for (const frequency of frequencies) {
      sound.tone(at, (until - beat) * quarter + 0.3, {
        frequency,
        type: 'triangle',
        volume: 0.009,
        attack: 0.02,
        hold: (until - beat) * quarter * 0.6,
      })
    }
  }
  // Sleigh bells shaken on every beat, harder on the first of each bar, through the whole chorus.
  for (let beat = 0; beat < 16; beat++) {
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
  // The string reeled back in: the arpeggio down, a note for every stretch of the string that goes in, so it quickens and slows down with it, and the star vanishing with a pop.
  for (const [index, frequency] of arpeggio.toReversed().entries()) {
    const at = rewinding + reeledBy((index + 0.5) / arpeggio.length) * (vanished - rewinding)
    strike(now + at, frequency, 0.4, 0.012, sound.pannerAt(starAt(at)))
  }
  sound.hiss(now + rewinding, vanished - rewinding, {
    filter: {
      type: 'bandpass',
      frequency: 900,
      end: 3200,
      q: 1.4,
    },
    volume: 0.02,
    attack: vanished - rewinding - 0.05,
  })
  pop(now + vanished, 0.07)
  sound.finish(2.5)
}

/** The share of the time reeling the string in takes by which `share` of it has gone in, see `reeling`. */
function reeledBy(share: number) {
  let [low, high] = [0, 1]
  for (let step = 0; step < 30; step++) {
    const middle = (low + high) / 2
    if (reeling(middle) < share) {
      low = middle
    } else {
      high = middle
    }
  }
  return (low + high) / 2
}
