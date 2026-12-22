import type {EyeArrivalId} from '../choice.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {eyeArrivalIds} from '../choice.ts'

const eyeArrivalSchema = optis({
  defaults: {
    eye_arrival: '',
  },
  normalizations: {
    eye_arrival: (value: unknown): EyeArrivalId | '' => eyeArrivalIds.find(id => id === value) ?? '',
  },
})

/** Reads the `?eye_arrival`, the id of the way the curator’s eye comes out of a work and goes back into it whatever the seed rolls, for looking at any of them in any game; empty for none or an id no arrival has. */
export function readEyeArrival(input: URL | string = typeof location === 'undefined' ? '' : location.href): EyeArrivalId | '' {
  return readPermalink(input, {schema: eyeArrivalSchema}).eye_arrival
}

/** the id of the arrival `?eye_arrival` asks for, read once at startup, or empty */
export const forcedEyeArrival = readEyeArrival()
