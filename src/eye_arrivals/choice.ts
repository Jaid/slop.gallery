import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'

/** The order counts: the default environment takes the first and all others roll by place in the list. */
export const eyeArrivalIds = ['liquid', 'canvas', 'periscope', 'whirlpool', 'eyelid'] as const
export type EyeArrivalId = typeof eyeArrivalIds[number]

/** One independent roll for the curator’s eye on every work of the game, unless one is `forced`. */
export function rolledEyeArrival(seed: number, forced: EyeArrivalId | '' = ''): EyeArrivalId {
  if (forced) {
    return forced
  }
  if (isDefaultSeed(seed)) {
    return eyeArrivalIds[0]
  }
  return environmentRandom(seed).makeChild(['interpretation', 'arrival']).rollItem(eyeArrivalIds)
}
