import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'

/** The order counts: the default environment takes the first and all others roll by place in the list. */
export const inhalationIds = ['wellspring', 'astrolabe', 'starfall', 'stormcall', 'slipstream', 'rupture', 'attractor', 'andromeda', 'roche', 'fission'] as const
export type InhalationId = typeof inhalationIds[number]

/** One independent roll for every portal of the game, not one per fusion or ingredient. */
export function rolledInhalation(seed: number): InhalationId {
  if (isDefaultSeed(seed)) {
    return inhalationIds[0]
  }
  return environmentRandom(seed).makeChild(['fusion', 'inhalation']).rollItem(inhalationIds)
}
