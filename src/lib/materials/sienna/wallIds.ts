/** the ids of the proposals for the Sienna’s walls, from the closest to the original damask to the farthest from it; `index.ts` holds the material of each */
export const siennaWallIds = ['tuned', 'lampas', 'velvet', 'cordovan', 'strata'] as const
/** the id of one of the proposals */
export type SiennaWallId = typeof siennaWallIds[number]

export const isSiennaWallId = (value: unknown): value is SiennaWallId => (siennaWallIds as ReadonlyArray<unknown>).includes(value)
