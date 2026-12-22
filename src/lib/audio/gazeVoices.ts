import type {EyeArrival} from '#src/eye_arrivals/index.ts'
import type {GazeMoment} from '../gallery/interpretation/Gaze.ts'
import type {Voice} from 'procedural-audio'

import {noise, osc} from 'procedural-audio'

import {arrivalVoicing} from './eyeArrivalVoices.ts'

/** what a recipe of the gaze’s sound knows of the moment it sounds, see `gazeCue` */
export type GazeCue = {
  /** how far the eye darts on to its next spot, in work sizes, for a dart or the landing after it */
  distance: number
  /** how many seconds the eye takes to dart on to its next spot, for a dart or the landing after it */
  duration: number
  /** how much louder a dart or the landing after it sounds the faster the eye moves, as a factor of the volumes of its recipe, 1 for a middling one and for any other moment */
  loudness: number
  /** how fast the eye moves on a dart or the one it landed from, 0–1, see `paceOf`, ½ for any other moment */
  pace: number
  /** how much higher a dart or the landing after it sounds the faster the eye moves, as a factor of the frequencies of its recipe, 1 for a middling one and for any other moment */
  pitch: number
  /** −1–1, which tells every sound of the same recipe apart a little */
  variation: number
}
/**
 * How the curator’s gaze sounds, see `GazeSound`: a recipe for each of its moments (see `GazeMoment`), and three layers held while it looks, each as loud as the gaze has it, which an empty one leaves silent.
 */
export type GazeVoicing = Record<Exclude<GazeMoment['kind'], Passage>, (cue: GazeCue) => Array<Voice>> & Record<Passage, (arrival: EyeArrival) => Array<Voice>> & {
  /** held while the eye darts on to its next spot, loudest halfway there, as loud as its beam shines */
  motion: ReadonlyArray<Voice>
  /** held while the eye rests on its spot, as loud as its beam shines */
  rest: ReadonlyArray<Voice>
  /** held while the beam shines, as loud as it shines */
  shine: ReadonlyArray<Voice>
}
/** the moments the eye comes out of the work and goes back into it, which sound as the arrival it does so by */
type Passage = 'appear' | 'leave'

/** how many seconds a held layer’s voices run before they loop */
const held = 2
const silent = () => []
/** A tiny click of bright noise, like a blade of an iris or a lens snapping into focus. */
function tick(delay: number, volume: number, frequency: number, q = 3): Voice {
  return noise(0.008, volume, {
    type: 'bandpass',
    frequency,
    q,
  }, {
    attack: 0.0006,
    delay,
  })
}
/** The servo turning the lens, gliding from `from` to `to` hertz over `length` seconds. */
function servo(from: number, to: number, delay: number, length: number, volume: number): Voice {
  return osc(from, length, volume, {
    type: 'triangle',
    endFrequency: to,
    attack: Math.min(0.05, length * 0.3),
    delay,
    filter: {
      type: 'lowpass',
      frequency: 2400,
    },
  })
}
/** The hologram’s hum at `frequency`, a sawtooth through a closed filter. */
const hum = (frequency: number, volume: number) => osc(frequency, held, volume, {
  type: 'sawtooth',
  filter: {
    type: 'lowpass',
    frequency: 700,
    q: 1.2,
  },
})
/**
 * How the curator’s gaze sounds, each part as loud against the name plate’s roll that follows the gaze as Jaid set it: the eye pops in and vanishes with the pair of sounds made for the arrival it does so by, see `eyeArrivalVoices`; its beam hums like a hologram’s, low and phasing slowly under a faint tone flickering twelve times a second like the scanlines; every dart whirs a lens’ servo, the higher and the louder the faster the eye moves, and every landing ticks into focus. Its glances, its noticing the caption and its flight to the name plate stay silent, so the name plate’s roll has the end to itself and the eye glides up to the plate without a sound, the more awkwardly for it, until it vanishes.
 * `GazeSound` reads it as it plays, so a review swapping its recipes and layers is heard at once.
 */
const gazeVoices: GazeVoicing = {
  appear: arrival => arrivalVoicing(arrival).appear(),
  leave: arrival => arrivalVoicing(arrival).leave(),
  dart: ({duration, loudness, pitch, variation}) => [servo(900 * pitch * (1 + 0.03 * variation), 1500 * pitch, 0, duration + 0.04, 0.003162 * loudness)],
  land: ({loudness, pitch, variation}) => [tick(0, 0.01581 * loudness, 4600 * Math.sqrt(pitch) * (1 + 0.04 * variation)), tick(0.028, 0.009487 * loudness, 3900 * Math.sqrt(pitch) * (1 + 0.04 * variation))],
  glance: silent,
  return: silent,
  notice: silent,
  fly: silent,
  arrive: silent,
  shine: [hum(82.41, 0.000297), hum(82.8, 0.0002025), osc(1318.51, held, 0.0000378), osc(1330.51, held, 0.0000378)],
  rest: [],
  motion: [],
}

export default gazeVoices
