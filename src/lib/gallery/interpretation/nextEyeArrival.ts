import type {EyeArrival} from '#src/eye_arrivals/index.ts'

import {mapValues} from 'es-toolkit'

import {eyeArrivalRandom, rollEyeArrival} from '#src/eye_arrivals/choice.ts'
import {eyeArrivals} from '#src/eye_arrivals/index.ts'
import {forcedEyeArrival} from '#src/eye_arrivals/lib/forcedEyeArrival.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'

/** one of each, which has no history, so any number of gazes move by it at once */
const arrivals = mapValues(eyeArrivals, Arrival => new Arrival)
const random = eyeArrivalRandom(environmentSeed)

/** The way the curator’s eye comes out of a work this time or goes back into it, which a gaze asks for as its eye pops in and again as it begins to vanish: the next one the game’s seed rolls, or always the one `?eye_arrival` asks for. */
export default function nextEyeArrival(): EyeArrival {
  return arrivals[rollEyeArrival(random, forcedEyeArrival)]
}
