/** a pointed leaf: its center, half-length and half-width, and the direction it points to in radians counterclockwise from +x */
type Leaf = readonly [center: readonly [x: number, y: number], length: number, width: number, angle: number]

/**
 * One damask motif’s drawing, mirrored about its vertical axis, in motif units: a seeded pomegranate in a cartouche of two tapering stems, crowned by a palmette and standing on back-to-back scrolls, with leaves along the diagonals of the repeat.
 *
 * Only numbers, so whatever draws it, a shader or a worker stamping it into a texture, draws the same.
 */
export const damaskMotif = {
  /** the pomegranate, an upright ellipse */
  heart: {
    center: [0, 0.12],
    radius: [0.34, 0.46],
  },
  /** each stem of the cartouche is an arc round the center, its half-width tapering with the height over and under its middle */
  stem: {
    center: [-0.5, 0.1],
    radius: 1.05,
    width: 0.1,
    /** how far over and under its middle it reaches, where its width would be down to its thinnest and how much of the width that takes away */
    reach: 0.86,
    taper: [0.95, 0.7],
  },
  leaves: [
    // the crown
    [[0, 1.08], 0.34, 0.1, Math.PI / 2],
    [[0.17, 0.98], 0.24, 0.07, 1.05],
    // the stem under the pomegranate
    [[0, -0.48], 0.28, 0.07, Math.PI / 2],
    // leaves sprouting from the cartouche, up and down the diagonals of the repeat
    [[0.74, 0.32], 0.32, 0.09, 0.8],
    [[0.72, -0.12], 0.26, 0.08, -0.6],
    // the pendant
    [[0, -1.12], 0.26, 0.08, -Math.PI / 2],
  ] satisfies ReadonlyArray<Leaf>,
  scroll: {
    center: [0.24, -0.86],
    radius: 0.16,
    width: 0.045,
    facing: 1.2,
  },
  /** the beads at the end of the scroll and on top of the crown, by center and radius */
  beads: [
    [[0.36, -0.98], 0.05],
    [[0, 1.52], 0.06],
  ],
  /** the lattice of fine cuts inside the pomegranate: its pitch along both diagonals, half the width of a cut and how far it keeps from the rind */
  seeds: {
    pitch: 0.13,
    width: 0.01,
    inset: 0.07,
  },
  /** the veins cut into the leaves: half their width, how far they are shifted back from the tip and how much of the leaf’s length they run along */
  veins: {
    width: 0.012,
    shift: 0.03,
    length: 0.6,
  },
  /** the small sprig between motifs, mirrored about both axes: its leaves, the gap round its heart and the heart */
  sprig: {
    leaves: [
      [[0, 0.36], 0.3, 0.085, Math.PI / 2],
      [[0.15, 0], 0.13, 0.05, 0],
      [[0.14, 0.22], 0.2, 0.06, 1],
    ] satisfies ReadonlyArray<Leaf>,
    gap: 0.1,
    heart: 0.06,
  },
} as const
/** the width and height of the half-drop repeat and the length of a motif unit, in meters */
export const damaskRepeat = {
  size: [0.6, 0.86],
  scale: 0.215,
} as const
