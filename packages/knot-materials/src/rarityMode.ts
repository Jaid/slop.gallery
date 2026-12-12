const rarityModes = ['true', 'false', 'edit'] as const
export type RarityMode = typeof rarityModes[number]

/** Knottingham-only selection policy. Omission defaults to rarity-aware ordering. */
export default function parseRarityMode(search = ''): RarityMode {
  const queryParameters = new URLSearchParams(search)
  const value = queryParameters.get('rarity') ?? 'true'
  const mode = rarityModes.find(candidate => candidate === value)
  if (!mode) {
    throw new Error('Knot rarity URL parameter must be true, false or edit.')
  }
  return mode
}
