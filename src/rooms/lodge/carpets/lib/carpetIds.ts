/** the ids of every carpet the Lodge may lay in front of its fire, the one it does by itself first; light enough for the query parameters to list without loading any of them */
export const carpetIds = ['lozenge', 'heirloom', 'heriz', 'log-cabin', 'trail-map'] as const
/** the id of one of the carpets */
export type CarpetId = typeof carpetIds[number]

export const isCarpetId = (value: unknown): value is CarpetId => (carpetIds as ReadonlyArray<unknown>).includes(value)
