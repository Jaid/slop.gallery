import type StableRandom from 'stable-random'

import {environmentRandom} from '#src/lib/environmentSeed.ts'

/** The order counts: arrivals roll by place in the list. */
export const eyeArrivalIds = ['liquid', 'canvas', 'periscope', 'whirlpool', 'eyelid'] as const
export type EyeArrivalId = typeof eyeArrivalIds[number]

/** what the environment of `seed` rolls its eye arrivals from, one after the other, see {@link rollEyeArrival} */
export const eyeArrivalRandom = (seed: number) => environmentRandom(seed).makeChild(['interpretation', 'arrival'])

/** Moves `random` on and rolls the next arrival, to come or to leave by, each as likely as the others, the one before included, unless one is `forced`. */
export function rollEyeArrival(random: StableRandom, forced: EyeArrivalId | '' = ''): EyeArrivalId {
  return forced || random.next().rollItem(eyeArrivalIds)
}
