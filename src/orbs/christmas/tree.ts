import {christmasColors} from '#src/lib/materials/christmasColors.ts'

/**
 * The little Christmas tree set in the Christmas Orb’s glass, in the orb’s own frame, in radii of the orb: the unit ball, y up.
 * The shader marches the fir’s tiers as a distance field and meets everything else in closed form, so whatever stands on or round the tree is laid out here, by {@link treeLayout}, where the tests can check that it stays inside the glass and clear of the needles.
 */

/** a tier of the fir: a skirt of branches round the trunk, coned to its top, its underside hollow, its branch tips standing out and drooping a little all round */
export type FirTier = {
  /** how high its hem hangs, between the branch tips */
  base: number
  /** how many branch tips stand out round it */
  branches: number
  /** the turn of its first branch tip, in radians, so the tips of neighboring tiers don’t line up */
  phase: number
  /** how far out its hem reaches between the branch tips */
  radius: number
  /** how high it is coned to */
  top: number
}
/** a fairy light on the string wound round the fir */
export type FairyLight = {
  /** its color, packed sRGB */
  color: number
  /** when it swells and fades, 0–1 of its own cycle */
  phase: number
  position: readonly [x: number, y: number, z: number]
  /** how many times a second it swells and fades, in radians */
  rate: number
}
/** a glass bauble hanging from a branch tip */
export type Bauble = {
  /** its lacquer, packed sRGB */
  color: number
  /** how long the wire hook it hangs by is, up from its top to the branch tip above, or 0 for one nestled among the needles */
  hook: number
  /** whether it is mirrored like metal rather than lacquered */
  metallic: boolean
  position: readonly [x: number, y: number, z: number]
  radius: number
}
/** a wrapped present under the tree, a box standing on the snow */
export type Present = {
  /** its middle */
  center: readonly [x: number, y: number, z: number]
  /** half its size along its own axes */
  half: readonly [x: number, y: number, z: number]
  /** its paper, packed sRGB */
  paper: number
  /** its ribbon, packed sRGB */
  ribbon: number
  /** its turn about y, in radians */
  turn: number
}
/** whatever stands on or round the tree */
export type TreeLayout = {
  /** every bauble on the tree, the hanging ones first, each lacquered or mirrored in turn */
  baubles: ReadonlyArray<Bauble>
  /** the fairy lights, evenly spaced along the string as it winds up round the tree */
  fairyLights: ReadonlyArray<FairyLight>
  /** the presents round the foot of the tree, peeking out between the lowest branches */
  presents: ReadonlyArray<Present>
}

/** the tiers from the bottom up, each tucked into the one below */
export const firTiers: ReadonlyArray<FirTier> = [
  {
    base: -0.44,
    top: 0,
    radius: 0.43,
    branches: 13,
    phase: 0.3,
  },
  {
    base: -0.26,
    top: 0.18,
    radius: 0.35,
    branches: 12,
    phase: 1.15,
  },
  {
    base: -0.09,
    top: 0.36,
    radius: 0.275,
    branches: 10,
    phase: 2,
  },
  {
    base: 0.08,
    top: 0.53,
    radius: 0.2,
    branches: 8,
    phase: 0.7,
  },
  {
    base: 0.25,
    top: 0.68,
    radius: 0.125,
    branches: 6,
    phase: 2.6,
  },
]
/** how far the branch tips stand out past the hem between them, as a share of a tier’s radius */
export const branchReach = 0.26
/** how far the branch tips droop below the hem between them, in radii of the orb */
export const branchDroop = 0.045
/** how sharply a branch tip stands out from the hem between the tips, as the power of a cosine round the tier */
export const tipSharpness = 4
/** how high the hollow under each tier rises in its middle, as a share of the tier’s height */
export const tierHollow = 0.3
/** the trunk, a short log from the snow up under the lowest tier: its radius, and where it starts and ends */
export const trunk = {
  radius: 0.05,
  bottom: -0.64,
  top: -0.3,
} as const
/** the snow the tree stands in, the top of a flattened ellipsoid sunk into the bottom of the glass, heaped highest round the trunk */
export const snowMound = {
  center: [0, -1.18, 0] as const,
  radii: [1.25, 0.62, 1.25] as const,
}
/** the star on top of the tree: its middle, how far its five points reach and how far in the notches between them lie, as a share of that */
export const treeStar = {
  center: [0, 0.725, 0] as const,
  radius: 0.088,
  notch: 0.45,
} as const
/** the fairy lights: how many there are on the string, how many times it winds round the tree, from how high to how high, how far out from the outline of the needles each bulb stands, in among the sparse outer ones where negative, and how large it is */
export const lightString = {
  count: 46,
  turns: 4.25,
  bottom: -0.39,
  top: 0.5,
  standoff: -0.008,
  bulb: 0.0125,
} as const
/** the bulbs’ colors along the string in turn: mostly warm white, now and then colored */
const bulbColors = [christmasColors.warm, christmasColors.red, christmasColors.warm, christmasColors.amber, christmasColors.warm, christmasColors.green, christmasColors.warm, christmasColors.blue] as const
/** the baubles’ colors in turn, round each tier and on up */
const baubleColors = [
  [christmasColors.red, false],
  [christmasColors.gold, true],
  [christmasColors.silver, true],
  [christmasColors.red, false],
  [christmasColors.blue, false],
  [christmasColors.gold, true],
] as const
/** deterministic pseudo-random fractions */
const hash = (index: number, seed: number) => {
  const value = Math.sin(index * 127.1 + seed * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
/** How far a branch tip stands out at the turn `angle` round a tier, 0 between the tips to 1 at one, peaked like the tips of fir branches. */
export function branchTip(tier: FirTier, angle: number) {
  return (0.5 + 0.5 * Math.cos(tier.branches * angle + tier.phase)) ** tipSharpness
}
/** How far out the needles of `tier` reach at the height `y` and the turn `angle` round the trunk, or 0 above and below it. */
export function tierReach(tier: FirTier, y: number, angle: number) {
  const tip = branchTip(tier, angle)
  const hem = tier.base - branchDroop * tip
  if (y > tier.top || y < hem) {
    return 0
  }
  const radius = tier.radius * (1 + branchReach * tip)
  return radius * Math.min(1, (tier.top - y) / (tier.top - hem))
}
/** How far out the fir’s needles reach at the height `y` and the turn `angle`, by whichever tier reaches furthest there. */
export function firReach(y: number, angle: number) {
  return Math.max(0, ...firTiers.map(tier => tierReach(tier, y, angle)))
}
/**
 * The distance from the point to the outline of the fir’s needles and its trunk, in radii of the orb, negative inside them, without the tufts the shader roughens it by: every tier is a cone over a hollow underside, swept round the trunk, its branch tips standing out and drooping. The needles grow sparse toward the outline, so something may brush it without seeming to stick into the tree.
 * `FirTreeOrbContents` marches the same field on the GPU.
 */
export function firDistance([x, y, z]: readonly [number, number, number]) {
  const out = Math.hypot(x, z)
  const angle = Math.atan2(z, x)
  let distance = Math.max(out - trunk.radius, Math.abs(y - (trunk.top + trunk.bottom) / 2) - (trunk.top - trunk.bottom) / 2)
  for (const tier of firTiers) {
    const tip = branchTip(tier, angle)
    const w = [out, y] as const
    const slope = segment(w, [0, tier.top], [tier.radius * (1 + branchReach * tip), tier.base - branchDroop * tip])
    const under = segment(w, [tier.radius * (1 + branchReach * tip), tier.base - branchDroop * tip], [0, tier.base + (tier.top - tier.base) * tierHollow])
    const edge = Math.min(slope.distance, under.distance)
    distance = Math.min(distance, slope.side < 0 && under.side < 0 ? -edge : edge)
  }
  return distance
}
/** The distance from the point `w` to the segment from `a` to `b`, in the half plane round the trunk’s axis, and on which side of it the point lies: negative to its right. */
function segment(w: readonly [number, number], a: readonly [number, number], b: readonly [number, number]) {
  const pa = [w[0] - a[0], w[1] - a[1]]
  const ba = [b[0] - a[0], b[1] - a[1]]
  const along = Math.min(1, Math.max(0, (pa[0] * ba[0] + pa[1] * ba[1]) / (ba[0] * ba[0] + ba[1] * ba[1])))
  return {
    distance: Math.hypot(pa[0] - ba[0] * along, pa[1] - ba[1] * along),
    side: ba[0] * pa[1] - ba[1] * pa[0],
  }
}
/** how far the shader’s tufts move the outline of the needles out at most, past {@link firDistance} */
export const tuftReach = 0.012
/** The point at height `y` and turn `angle`, `out` radii from the trunk’s axis. */
const around = (y: number, angle: number, out: number) => [Math.cos(angle) * out, y, Math.sin(angle) * out] as const
/** The fairy lights, evenly spaced along the string as it winds up round the tree, each nestled in among the sparse outer needles there. */
const layFairyLights = (): ReadonlyArray<FairyLight> => {
  const {bottom, count, standoff, top, turns} = lightString
  // The string’s path in fine steps, which the bulbs are spaced evenly along.
  const samples = 2000
  const path = Array.from({length: samples + 1}, (_, index) => {
    const t = index / samples
    const y = bottom + (top - bottom) * t
    const angle = Math.PI * 2 * turns * t + 0.4
    return around(y, angle, firReach(y, angle) + standoff)
  })
  const lengths = [0]
  for (let index = 1; index < path.length; index++) {
    const [a, b] = [path[index - 1], path[index]]
    lengths.push(lengths[index - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]))
  }
  const total = lengths.at(-1)!
  return Array.from({length: count}, (_, index) => {
    const wanted = total * (index + 0.5) / count
    const sample = lengths.findIndex(length => length >= wanted)
    return {
      position: path[sample],
      color: bulbColors[index % bulbColors.length],
      phase: hash(index, 1),
      rate: 0.7 + hash(index, 2) * 1.6,
    }
  })
}
/** how far a hanging bauble keeps clear of the outline of the needles, less than nothing, so their sparse tips brush it */
export const hangingClearance = -0.006
/** how much of a nestled bauble’s radius sinks in past the outline of the needles, where they are still sparse */
export const nestledSink = 0.25
/** Whether a bauble of `radius` at `position` keeps `margin` clear of the outline of the needles. */
const clearOfNeedles = (position: readonly [number, number, number], radius: number, margin: number) => firDistance(position) >= radius + margin
/** The baubles: one hanging under every third branch tip of each tier but the lowest, whose would hang over the snow, and the highest, which is too small, never two on neighboring tips where the round closes, smaller further up, each on a hook from the tip, lowered until it hangs clear of the needles, or pushed out where the tier below is in the way. */
const layHanging = (): ReadonlyArray<Omit<Bauble, 'color' | 'metallic'>> => firTiers.flatMap((tier, tierIndex) => (tierIndex === 0 || tierIndex === firTiers.length - 1 ? [] : (() => {
  const baseRadius = 0.033 - tierIndex * 0.003
  return Array.from({length: tier.branches}, (_, branch) => branch).filter(branch => (branch + tierIndex) % 3 === 0 && branch <= tier.branches - 3 + tierIndex % 3).map(branch => {
    // a little larger or smaller than the others of its tier
    const radius = baseRadius * (0.85 + hash(branch, tierIndex + 7) * 0.3)
    // the turn at which the branch tip stands out furthest
    const angle = (Math.PI * 2 * branch - tier.phase) / tier.branches
    const tip = tier.radius * (1 + branchReach) - radius * 1.1
    const hung = tier.base - branchDroop - radius - 0.008
    // Down on a longer hook first, out past the tip only where the tier below is in the way.
    let position = around(hung, angle, tip)
    for (let step = 0; !clearOfNeedles(position, radius, hangingClearance); step++) {
      const lower = around(hung - step * 0.002, angle, tip)
      position = clearOfNeedles(lower, radius, hangingClearance) ? lower : around(hung, angle, tip + step * 0.002)
    }
    return {
      position,
      radius,
      hook: tier.base - branchDroop - position[1] - radius + 0.006,
    }
  })
})()))
/** Small baubles nestled among the needles, halfway up each tier between its branch tips, where nothing could hang: each pushed out from the trunk until only part of it sinks in among the sparse outer needles. */
const layNestled = (): ReadonlyArray<Omit<Bauble, 'color' | 'metallic'>> => firTiers.flatMap((tier, index) => {
  const radius = 0.03 - index * 0.003
  const y = tier.base + (tier.top - tier.base) * 0.35
  const count = [6, 4, 3, 3, 2][index]
  return Array.from({length: count}, (_, place) => {
    // halfway between two branch tips, spread round the tier and turned on from tier to tier
    const branch = Math.floor(tier.branches * (place + index * 0.37) / count) + 0.5
    const angle = (Math.PI * 2 * branch - tier.phase) / tier.branches
    let out = 0.05
    while (!clearOfNeedles(around(y, angle, out), radius, -radius * nestledSink)) {
      out += 0.002
    }
    return {
      position: around(y, angle, out),
      radius,
      hook: 0,
    }
  })
})
/** Every bauble on the tree, the hanging ones first, each lacquered or mirrored in turn. */
const layBaubles = (): ReadonlyArray<Bauble> => [...layHanging(), ...layNestled()].map((bauble, index) => {
  const [color, metallic] = baubleColors[index % baubleColors.length]
  return {
    ...bauble,
    color,
    metallic,
  }
})
/** How high the snow lies at the point `x`, `z`. */
export function snowHeight(x: number, z: number) {
  const {center, radii} = snowMound
  return center[1] + radii[1] * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (radii[0] * radii[0])))
}
/** A present standing on the snow at the turn `angle` round the trunk, `out` radii from its axis, sunk a little into the snow. */
const present = (angle: number, out: number, half: readonly [number, number, number], turn: number, paper: number, ribbon: number): Present => {
  const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out]
  return {
    center: [x, snowHeight(x, z) + half[1] - 0.012, z],
    half,
    turn,
    paper,
    ribbon,
  }
}
/** the turn of the gap between the branch tips of the lowest tier after the tip `branch` */
const lowGap = (branch: number) => (Math.PI * (2 * branch + 1) - firTiers[0].phase) / firTiers[0].branches
/** The presents round the foot of the tree, peeking out between the lowest branches. */
const layPresents = (): ReadonlyArray<Present> => [
  present(lowGap(1), 0.41, [0.06, 0.05, 0.055], 0.5, christmasColors.red, christmasColors.gold),
  present(lowGap(4), 0.43, [0.05, 0.04, 0.065], -0.3, christmasColors.snow, christmasColors.red),
  present(lowGap(5) + 0.1, 0.33, [0.04, 0.032, 0.04], 0.9, christmasColors.gold, christmasColors.red),
  present(lowGap(7), 0.42, [0.058, 0.052, 0.05], 0.2, christmasColors.blue, christmasColors.silver),
  present(lowGap(10), 0.4, [0.048, 0.04, 0.052], -0.7, christmasColors.burgundy, christmasColors.gold),
]
let layout: TreeLayout | undefined

/** Whatever stands on or round the tree, laid out the first time the Christmas Orb’s glass or a test asks for it rather than as the module loads, since the orbs load with every world, whether a Christmas Orb turns up in it or not, and fitting the lights and baubles to the needles takes milliseconds. */
export function treeLayout() {
  layout ??= {
    baubles: layBaubles(),
    fairyLights: layFairyLights(),
    presents: layPresents(),
  }
  return layout
}
