/** the ids of every stone there is, the default seed’s first; `index.ts` holds the material of each, which lives in the folder of its id */
export const stoneIds = ['sawn', 'statuario', 'alabaster', 'tigers-eye', 'carnelian', 'opal', 'pietra-serena', 'jadeite', 'bath'] as const
/** the id of one of the stones */
export type StoneId = typeof stoneIds[number]

export const isStoneId = (value: unknown): value is StoneId => (stoneIds as ReadonlyArray<unknown>).includes(value)
