import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'

export const trailIds = ['filandre', 'flint', 'great-rift', 'daybreak', 'ring-of-fire', 'nishiki', 'cestum', 'ikat', 'vela', 'ikeya', 'morehouse', 'vortex', 'pons', 'geminid'] as const
export type TrailDesign = typeof trailIds[number]

/** Sapphire, coral and gold, shared with the Chiffon ring. */
export const jewels = [[0.08, 0.42, 1.65], [1.7, 0.36, 0.12], [1.35, 1.1, 0.38]] as const

/** One trail for all ingredients of every fusion in the environment. Its roll is independent of the inhalation and rings. */
export function rolledTrail(seed: number): TrailDesign {
  if (isDefaultSeed(seed)) {
    return 'morehouse'
  }
  return environmentRandom(seed).makeChild(['fusion', 'trail']).rollItem(trailIds)
}
