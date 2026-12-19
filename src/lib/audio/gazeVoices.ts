import type {GazeMoment} from '../gallery/interpretation/Gaze.ts'
import type {Voice} from 'procedural-audio'

import {noise, osc} from 'procedural-audio'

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
export type GazeVoicing = Record<GazeMoment['kind'], (cue: GazeCue) => Array<Voice>> & {
  /** held while the eye darts on to its next spot, loudest halfway there, as loud as its beam shines */
  motion: ReadonlyArray<Voice>
  /** held while the eye rests on its spot, as loud as its beam shines */
  rest: ReadonlyArray<Voice>
  /** held while the beam shines, as loud as it shines */
  shine: ReadonlyArray<Voice>
}

/** how many seconds a held layer’s voices run before they loop */
const held = 2
/** how many seconds the lens takes to open blade by blade and snap into focus as the eye pops in, however long the eye takes, see `feel.appearSound` */
const opening = 0.6
/** how many seconds the hologram takes to power down as the eye vanishes, however long the eye takes, see `feel.vanishSound` */
const poweringDown = 0.3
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
 * How the curator’s gaze sounds, as Jaid picked it part by part from five proposals in its review, each part as loud against the name plate’s roll that follows the gaze as he set it: the eye pops in like a camera’s lens, with a soft puff, its iris opening blade by blade with a servo whirring and snapping into focus as the beam lights, which hums like a hologram’s, low and phasing slowly under a faint tone flickering twelve times a second like the scanlines; every dart whirs the servo, the higher and the louder the faster the eye moves, and every landing ticks into focus; the eye vanishes like a hologram powering down, with a falling sweep, a thoom and a click. Its glances, its noticing the caption and its flight to the name plate stay silent, so the name plate’s roll has the end to itself and the eye glides up to the plate without a sound, the more awkwardly for it, until it vanishes.
 * The pop-in and the vanishing take as long as they were picked at, however long the eye takes to rise out of the work and to dive back in; `GazeSound` plays them as late after the eye’s moment as `feel.appearSound` and `feel.vanishSound` have it.
 * `GazeSound` reads it as it plays, so a review swapping its recipes and layers is heard at once.
 */
const gazeVoices: GazeVoicing = {
  appear: () => [
    osc(240, 0.1, 0.0324, {
      endFrequency: 640,
      attack: 0.004,
    }),
    noise(0.07, 0.0324, {
      type: 'lowpass',
      frequency: 2000,
      endFrequency: 500,
      q: 0.7,
    }, {attack: 0.008}),
    ...Array.from({length: 5}, (_, index) => tick(0.45 * opening + index * 0.028, 0.0324 * (1 - index * 0.12), 5200 + index * 300, 4)),
    servo(780, 1350, 0.45 * opening, 0.45 * opening + 0.05, 0.0081),
    noise(0.006, 0.0378, {
      type: 'highpass',
      frequency: 4500,
    }, {
      attack: 0.0005,
      delay: opening,
    }),
    osc(2350, 0.03, 0.00675, {
      attack: 0.001,
      delay: opening,
    }),
  ],
  dart: ({duration, loudness, pitch, variation}) => [servo(900 * pitch * (1 + 0.03 * variation), 1500 * pitch, 0, duration + 0.04, 0.003162 * loudness)],
  land: ({loudness, pitch, variation}) => [tick(0, 0.01581 * loudness, 4600 * Math.sqrt(pitch) * (1 + 0.04 * variation)), tick(0.028, 0.009487 * loudness, 3900 * Math.sqrt(pitch) * (1 + 0.04 * variation))],
  glance: silent,
  return: silent,
  notice: silent,
  fly: silent,
  arrive: silent,
  leave: () => [
    osc(1400, poweringDown + 0.05, 0.0165, {
      type: 'triangle',
      endFrequency: 70,
      attack: 0.01,
    }),
    noise(poweringDown, 0.0396, {
      type: 'bandpass',
      frequency: 3200,
      endFrequency: 280,
      q: 2,
    }, {attack: 0.02}),
    osc(80, 0.22, 0.033, {
      endFrequency: 42,
      delay: 0.85 * poweringDown,
    }),
    noise(0.004, 0.0396, {
      type: 'highpass',
      frequency: 3500,
    }, {delay: poweringDown}),
  ],
  shine: [hum(82.41, 0.000297), hum(82.8, 0.0002025), osc(1318.51, held, 0.0000378), osc(1330.51, held, 0.0000378)],
  rest: [],
  motion: [],
}

export default gazeVoices
