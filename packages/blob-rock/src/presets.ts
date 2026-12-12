/** Blob count from 1 to 16. The remaining controls are percentages from 0 to 100. */
export type Shape = {
  /** Includes the central blob. */
  blobs: number
  /** How deeply the fracture planes cut into the stone. */
  facets: number
  /** Vertical compression, from the original proportions to 24% of the height. */
  flatten: number
  /** How far the blobs melt into one another. */
  fusion: number
  /** Distortion of each blob and weathering of the finished surface. */
  noise: number
  /** How far the blobs are scattered around the core. */
  spread: number
}

export const presets = {
  meld: {
    blobs: 8,
    spread: 81,
    fusion: 50,
    noise: 55,
    facets: 44,
    flatten: 26,
  },
  river: {
    blobs: 5,
    spread: 42,
    fusion: 92,
    noise: 23,
    facets: 15,
    flatten: 69,
  },
  crag: {
    blobs: 11,
    spread: 71,
    fusion: 44,
    noise: 78,
    facets: 89,
    flatten: 14,
  },
  colony: {
    blobs: 14,
    spread: 99,
    fusion: 24,
    noise: 26,
    facets: 0,
    flatten: 21,
  },
} as const satisfies Record<string, Shape>

export type Preset = keyof typeof presets
