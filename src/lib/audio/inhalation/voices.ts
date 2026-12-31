import type Cue from './Cue.ts'
import type {Effect} from 'procedural-audio'

import {highPass as highPassAt} from 'procedural-audio'

import {sampleRate} from './choice.ts'

export {saw} from 'procedural-audio'

/** What the scores share: the key they are in, their oscillators and their effects. */
export const turn = Math.PI * 2
export const sides = [-1, 1]
/** E major from the bottom up, the harmony the ingredient latches pick up */
export const [e1, gis3, b3, e4, gis4, b4, e5, gis5, b5] = [41.203, 207.652, 246.942, 329.628, 415.305, 493.883, 659.255, 830.609, 987.767]
export const spread = (cue: Cue) => cue.random() * 2 - 1
/** Plays into a mix of its own, whose channels each run through a chain of effects before they join the score. */
export function bus(cue: Cue, play: (own: Cue) => void, chain: () => Effect) {
  cue.bus(play, chain)
}
/** What a low pass leaves out, so a distorted wave keeps no offset. */
export const highPass = (frequency: number) => highPassAt(sampleRate, frequency)
/** A kick under the snap. */
export function thump(cue: Cue, gain: number, from = 176, length = 0.3) {
  cue.tone({
    at: 0,
    frequency: from,
    end: e1,
    bend: 0.16,
    attack: 0.003,
    length,
    gain,
    partials: [0.42, 0.2, 0.08],
  })
}
/** A struck body, whose higher modes are quieter and die sooner. */
export function struck(cue: Cue, {at, frequency, gain, length, pan = 0, ratios, soft = 0.5}: {
  at: number
  frequency: number
  gain: number
  length: number
  pan?: number
  ratios: ReadonlyArray<number>
  soft?: number
}) {
  for (const [i, ratio] of ratios.entries()) {
    cue.tone({
      at,
      attack: 0.0008,
      frequency: frequency * ratio,
      gain: gain / (1 + i * soft),
      length: length / ratio ** 0.6,
      pan,
    })
  }
}
/** A cloud of short, damped bubble resonances. Smaller bubbles ring higher and die sooner. */
export function foam(cue: Cue, at: number, length: number, count: number, shape: (t: number) => [pitch: number, gain: number, pan: number]) {
  for (let i = 0; i < count; i++) {
    const t = (i + cue.random()) / count
    const [pitch, gain, pan] = shape(t)
    const frequency = pitch * 2 ** (cue.random() * 1.8 - 0.9)
    cue.tone({
      at: at + length * t,
      frequency,
      end: frequency * (1.07 + 0.37 * cue.random()),
      length: Math.min(0.13, (18 + 24 * cue.random()) / frequency),
      attack: 0.00055,
      gain: gain * (0.32 + cue.random() ** 2),
      pan,
    })
  }
}
