import {christmasColors} from '#src/lib/materials/christmasColors.ts'

/**
 * The little Christmas tree set in the Christmas Orb’s glass, in the orb’s own frame, in radii of the orb: the unit ball, y up.
 * Its fir grows like a real one: whorls of branches spread out round a trunk, every branch a stem that rises out of the trunk and bends down toward its tip, with twigs growing forward out of it on both sides by turns, like the barbs of a feather, every twig wrapped in needles. The shader marches it as a distance field and meets everything else in closed form, so whatever stands on or round the tree is laid out here, by {@link treeLayout}, where the tests can check that it stays inside the glass and clear of the needles; {@link firDistance} mirrors the shader’s field for that.
 */

/** a whorl of the fir: branches spreading out round the trunk from one height, like those of one year’s growth */
export type FirWhorl = {
  /** how many branches spread out round it */
  branches: number
  /** the index of its first branch among {@link firBranches} */
  first: number
  /** how high its branches leave the trunk */
  height: number
  /** the turn of its first branch, in radians, so the branches of neighboring whorls don’t line up */
  phase: number
  /** how steeply its branches leave the trunk, as rise over run */
  rise: number
  /** the tangent of half the angle round the trunk each of its branches has to itself, which their twigs keep within */
  room: number
}
/** a branch of the fir: its stem rises out of the trunk and bends down toward its tip, `a` out from the trunk’s axis rise·a − sag·a² above its whorl’s height */
export type FirBranch = {
  /** the way it reaches out, a unit vector in the ground plane */
  direction: readonly [x: number, z: number]
  /** how far it reaches out from the trunk’s axis to the tip of its stem */
  length: number
  /** how fast its stem bends down */
  sag: number
  /** how far its twigs reach out to either side of its stem at most */
  spread: number
  /** how far out along its stem its twigs start, within the spacing of twigs, so the twigs of neighboring branches don’t line up */
  stagger: number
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
  /** how long the wire hook it hangs by is, up from its top to the branch above, or 0 for one nestled among the twigs */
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
  /** the presents round the foot of the tree, peeking out from under the lowest branches */
  presents: ReadonlyArray<Present>
}
/** how far the needles of a whorl’s branches reach: out from the trunk’s axis, and up and down from the whorl’s height */
export type WhorlReach = {
  down: number
  out: number
  up: number
}
/** how far the fir’s branches reach up and down from their whorl’s height, and the cone round the trunk’s axis that holds all of them */
export type FirExtent = {
  /** the cone that holds every branch: its apex on the trunk’s axis, and how far out it reaches per radius down from it */
  cone: {
    apex: number
    slope: number
  }
  /** how far below its whorl’s height the needles of any whorl reach at most */
  down: number
  /** how far the needles of each whorl reach */
  reaches: ReadonlyArray<WhorlReach>
  /** how far above its whorl’s height the needles of any whorl reach at most */
  up: number
}

/** the whorls of the fir from the bottom up: how many there are, how high the lowest grows, how far apart they grow and how far each strays from its place at most, up or down */
export const whorlRows = {
  count: 10,
  lowest: -0.41,
  spacing: 0.114,
  stray: 0.005,
} as const
/** how the branches of the lowest whorl and of the highest grow, the others in between: how steeply they leave the trunk, as rise over run, how far below their whorl’s height their tips droop, and how many spread out round the trunk, the more the further they reach; the branches of the higher whorls reach up more steeply, those of the lower ones droop further, so every whorl spreads out like an umbrella over the one below */
export const whorlGrowth = {
  rise: [0.38, 0.8],
  droop: [0.075, 0.035],
  branches: [13, 8],
} as const
/** the outline of the fir through the tips of its branches: how far out the lowest tips reach, how low they hang, the top of the leader, where the outline closes, and how much fuller than a cone it grows, as the power of its taper */
export const firOutline = {
  radius: 0.53,
  bottom: -0.485,
  top: 0.7,
  fullness: 0.9,
} as const
/** the twigs every stem grows in four blades round it by turns: how far apart they grow along it in each blade, at which angle forward from it, how thick the needles round them stand at their base and at their tip, how much flatter than thick that is, across the blade, how steeply they turn up out of the stem, as rise over run, how far they bend down over their length, per their length squared, how far out to either side they reach at most, as a share of their stem’s length, and how far out along the stem they start, as a share of its length */
export const firTwigs = {
  spacing: 0.017,
  angle: 0.85,
  thickness: 0.0095,
  tip: 0.004,
  flatness: 0.6,
  lift: 0.2,
  bend: 2,
  spread: 0.25,
  start: 0.06,
} as const
/** the four blades of twigs round every stem, seen down the stem like an X: how steeply the two upper ones stand up to either side and the two lower ones hang down, in radians, and how far each pair reaches as a share of the twigs’ reach, the hanging ones furthest, like the skirt of the branch */
export const firBlades = {
  upper: {
    elevation: 0.45,
    reach: 0.75,
  },
  lower: {
    elevation: -0.7,
    reach: 1.15,
  },
} as const
/** the stem of every branch: how thick it is at the trunk and at its tip */
export const firStem = {
  base: 0.0062,
  tip: 0.0035,
} as const
/** the leader, the shoot that stands up to the top of the tree out of the trunk, bushy with short twigs all round from the middle whorl up, so the trunk never shows between the upper whorls: the whorl it starts at, how far apart its twigs grow, how many grow round it at each place, at which angle up from it, how far they reach at its foot, tapering to nothing at its top, and how thick they are at their base */
export const firLeader = {
  whorl: 3,
  spacing: 0.013,
  around: 5,
  angle: 0.75,
  reach: 0.09,
  thickness: 0.0075,
} as const
/** how much of the angle round the trunk each branch has to itself its twigs leave free, so they stay clear of the neighboring branches however far those stray */
const roomMargin = 0.12
/** the trunk, from the snow up into the leader: its radius at its foot, how thin it tapers to from the lowest whorl to its top, and where it starts and ends */
export const trunk = {
  radius: 0.032,
  tip: 0.006,
  bottom: -0.64,
  top: 0.55,
} as const
/** the snow the tree stands in, the top of a flattened ellipsoid sunk into the bottom of the glass, heaped highest round the trunk */
export const snowMound = {
  center: [0, -1.18, 0] as const,
  radii: [1.25, 0.62, 1.25] as const,
}
/** the star on top of the tree: its middle, how far its five points reach and how far in the notches between them lie, as a share of that */
export const treeStar = {
  center: [0, 0.745, 0] as const,
  radius: 0.088,
  notch: 0.45,
} as const
/** the fairy lights: how many there are on the string, how many times it winds round the tree, from how high to how high, how far above the needles of the branch it rests on the middle of each bulb sits, and how large it is */
export const lightString = {
  count: 46,
  turns: 4.25,
  bottom: -0.38,
  top: 0.5,
  perch: 0.006,
  bulb: 0.0125,
} as const
/** the bulbs’ colors along the string in turn: mostly warm white, now and then colored */
const bulbColors = [christmasColors.warm, christmasColors.red, christmasColors.warm, christmasColors.amber, christmasColors.warm, christmasColors.green, christmasColors.warm, christmasColors.blue] as const
/** the baubles’ colors in turn, round each whorl and on up */
const baubleColors = [
  [christmasColors.red, false],
  [christmasColors.gold, true],
  [christmasColors.silver, true],
  [christmasColors.red, false],
  [christmasColors.blue, false],
  [christmasColors.gold, true],
] as const
/** the golden angle, by which each whorl turns on from the one below, like the branches of a real fir */
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
/** deterministic pseudo-random fractions */
const hash = (index: number, seed: number) => {
  const value = Math.sin(index * 127.1 + seed * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
/** How far out the fir’s outline reaches at the height `y`, through the tips of its branches. */
export function outlineRadius(y: number) {
  const {bottom, fullness, radius, top} = firOutline
  return radius * clamp((top - y) / (top - bottom)) ** fullness
}
/** How the branches of the whorl `index` grow, between how those of the lowest whorl and of the highest do. */
const grown = (key: 'droop' | 'rise', index: number) => {
  const [lowest, highest] = whorlGrowth[key]
  return lowest + (highest - lowest) * (index / (whorlRows.count - 1)) ** (key === 'rise' ? 1.3 : 1)
}
/** The whorls, laid out as the module loads, which takes only a few dozen operations. */
export const firWhorls: ReadonlyArray<FirWhorl> = (() => {
  const {count, lowest, spacing, stray} = whorlRows
  let first = 0
  return Array.from({length: count}, (_, index) => {
    const height = lowest + index * spacing + (hash(index, 11) - 0.5) * 2 * stray
    const [most, fewest] = whorlGrowth.branches
    const branches = Math.round(fewest + (most - fewest) * outlineRadius(height - grown('droop', index)) / firOutline.radius)
    const whorl = {
      height,
      branches,
      phase: index * goldenAngle % (Math.PI * 2),
      rise: grown('rise', index),
      room: Math.tan(Math.PI / branches * (1 - roomMargin)),
      first,
    }
    first += branches
    return whorl
  })
})()
let branches: ReadonlyArray<FirBranch> | undefined
/** a blade of twigs round a stem */
export type FirBlade = typeof firBlades.lower | typeof firBlades.upper
/** Every branch of the fir, whorl by whorl, each a little longer or shorter, turned and drooping a little more or less than its neighbors; laid out the first time the shader or a test asks for them. */
export function firBranches() {
  branches ??= firWhorls.flatMap((whorl, index) => Array.from({length: whorl.branches}, (_, place) => {
    const seed = whorl.first + place
    const angle = whorl.phase + (place + (hash(seed, 3) - 0.5) * roomMargin) * Math.PI * 2 / whorl.branches
    const droop = grown('droop', index) * (0.75 + 0.5 * hash(seed, 5))
    const length = outlineRadius(whorl.height - droop) * (0.9 + 0.14 * hash(seed, 7))
    return {
      direction: [Math.cos(angle), Math.sin(angle)] as const,
      length,
      sag: (whorl.rise * length + droop) / (length * length),
      spread: firTwigs.spread * length,
      stagger: hash(seed, 9) * firTwigs.spacing,
    }
  }))
  return branches
}
/** the turn round a stem, up from straight out to the side, where the upper blades of its twigs give way to the lower ones, halfway between them */
const bladeParting = (firBlades.upper.elevation + firBlades.lower.elevation) / 2
/** How far the twigs of a blade growing `base` out along a branch’s stem reach out across their blade: furthest a third of the way out, tapering to nothing at the tip, and never into the room of the neighboring branches. */
export function twigReach(branch: FirBranch, room: number, base: number, blade: FirBlade) {
  const along = clamp(base / branch.length)
  return Math.max(0, Math.min(branch.spread * blade.reach * 2.6 * (1 - along) * Math.sqrt(along), (base * room - firTwigs.thickness) / Math.cos(blade.elevation)))
}
/** How thick a stem is `share` of the way out to its tip. */
const stemThickness = (share: number) => firStem.base + (firStem.tip - firStem.base) * share
/** A triangle wave of period 1 between 0 and 1, which, unlike the fraction of a number, never jumps, so a rounding error can’t flip it from one end to the other. */
const triangle = (value: number) => Math.abs(2 * (value - Math.floor(value)) - 1)
/** the golden ratio’s fraction, and the fractions of its multiples by which a blade and a branch turn the roll of {@link twigVariety} on */
export const twigRolls = (() => {
  const golden = (Math.sqrt(5) - 1) / 2
  return {
    station: golden,
    blade: 32 * golden - Math.floor(32 * golden),
    branch: 128 * golden - Math.floor(128 * golden),
  }
})()
/**
 * A pseudo-random fraction for the twig `station` of the blade `blade` of the branch `branch`, which the shader rolls alike: the golden ratio’s multiples of the twig’s number, `branch` × 128 + `blade` × 32 + `station`, taken by their fractions so no product grows large, then scrambled once by a few dozen, both by a triangle wave, so the GPU’s single precision lands within a hundredth of the CPU’s and never on the far side of a jump.
 * Every twig grows a little longer or shorter than its neighbors by it, so the blades never line up like the barbs of a feather.
 */
export function twigVariety(branch: number, blade: number, station: number) {
  const first = triangle(branch * twigRolls.branch + blade * twigRolls.blade + station * twigRolls.station)
  return triangle(first * 13.37 + (branch * 128 + blade * 32 + station) * 0.0123)
}
/** how much shorter or longer the twigs grow by their {@link twigVariety}: the shortest share of their reach and how much more the longest grow */
export const twigLengths = [0.6, 0.55] as const
/**
 * The distance from a point to the needles of `branch` of `whorl`, in radii of the orb, negative inside them, `a` out along the branch’s direction from the trunk’s axis, `b` across it and `y` up, like the shader’s.
 * Round the stem, its twigs grow in four blades, which the point’s side of the stem and whether it lies above or below the parting of the blades pick from: each twig grows forward out of the stem, turns up and bends down again, and those of each blade grow a quarter of the spacing further out than those of the one before, so they never line up.
 */
export function branchDistance(whorl: FirWhorl, index: number, a: number, b: number, y: number) {
  const {angle, bend, lift, spacing, start, thickness, tip} = firTwigs
  const branch = firBranches()[index]
  const {length, sag, stagger} = branch
  // the stem, from the trunk’s axis out to its tip
  const along = clamp(a, 0, length)
  const above = y - (whorl.height + whorl.rise * along - sag * along * along)
  const stem = Math.hypot(a - along, b, above) - stemThickness(along / length)
  // the blade nearest the point, and where in its plane the point lies: out along it from the stem and across it
  const side = Math.abs(b)
  const upper = above > side * Math.tan(bladeParting)
  const blade = upper ? firBlades.upper : firBlades.lower
  const [bladeCosine, bladeSine] = [Math.cos(blade.elevation), Math.sin(blade.elevation)]
  const outward = side * bladeCosine + above * bladeSine
  const athwart = above * bladeCosine - side * bladeSine
  // the nearest twig of that blade
  const bladeIndex = (b > 0 ? 1 : 0) + (upper ? 2 : 0)
  const offset = stagger + spacing * bladeIndex / 4
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
  const station = clamp(Math.round((a - outward * cosine / sine - offset) / spacing), Math.ceil((start * length - offset) / spacing), Math.floor((length - offset) / spacing))
  const base = station * spacing + offset
  const reach = Math.max(twigReach(branch, whorl.room, base, blade) * (twigLengths[0] + twigLengths[1] * twigVariety(index, bladeIndex, station)) / sine, 1e-4)
  const forward = a - base
  const out = forward * cosine + outward * sine
  const on = clamp(out, 0, reach)
  const across = forward * sine - outward * cosine
  const curl = (lift - bend * on) * on * bladeCosine
  return Math.min(stem, needlesDistance(across, out - on, athwart - curl, thickness + (tip - thickness) * on / reach))
}
/**
 * The distance from a point to the needles round a twig, from its offset to the nearest point on the twig: across the twig within its blade, along it and across the blade, where the needles stand {@link firTwigs}’ flatness as far as within it, `radius` round the twig.
 * It estimates the distance to that flattened round, close to the truth near the needles, like Íñigo Quílez’s ellipsoid estimate, so the march need not creep up on them.
 */
export function needlesDistance(across: number, along: number, athwart: number, radius: number) {
  const height = radius * firTwigs.flatness
  const k0 = Math.hypot(across / radius, along / radius, athwart / height)
  const k1 = Math.hypot(across / (radius * radius), along / (radius * radius), athwart / (height * height))
  return k0 * (k0 - 1) / Math.max(k1, 1e-6)
}
/** The distance from a point to the needles of the nearest branch of `whorl` round the trunk, in radii of the orb, negative inside them. */
export function whorlDistance(whorl: FirWhorl, x: number, y: number, z: number) {
  const sector = Math.PI * 2 / whorl.branches
  const place = Math.round((Math.atan2(z, x) - whorl.phase) / sector)
  const index = whorl.first + place - Math.floor(place / whorl.branches) * whorl.branches
  const [dx, dz] = firBranches()[index].direction
  return branchDistance(whorl, index, x * dx + z * dz, dx * z - dz * x, y)
}
/** where the leader starts, at its whorl */
export const leaderBottom = firWhorls[firLeader.whorl].height
/** How far the leader’s twigs growing at the height `base` reach out from it, the less the higher up. */
const leaderTwigReach = (base: number) => firLeader.reach * clamp((firOutline.top - base) / (firOutline.top - leaderBottom))
/** The distance from a point to the leader, the slender shoot standing up out of the highest whorl to the top, with its twigs, in radii of the orb, negative inside it: the two places of twigs nearest the point, every place turned on from the one below by the golden angle. */
export function leaderDistance([x, y, z]: readonly [number, number, number]) {
  const {angle, around, spacing, thickness} = firLeader
  const out = Math.hypot(x, z)
  const height = clamp(y, leaderBottom, firOutline.top)
  let distance = Math.hypot(out, y - height) - stemThickness(0.5 + 0.5 * (height - leaderBottom) / (firOutline.top - leaderBottom))
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
  const last = Math.floor((firOutline.top - leaderBottom) / spacing) - 1
  const nearest = Math.round((y - out * cosine / sine - leaderBottom) / spacing)
  for (const place of [nearest, nearest + 1]) {
    const station = clamp(place, 0, last)
    const base = leaderBottom + station * spacing
    const sector = Math.PI * 2 / around
    const offset = Math.atan2(z, x) - station * goldenAngle
    const delta = offset - Math.round(offset / sector) * sector
    const radial = out * Math.cos(delta)
    const lateral = out * Math.sin(delta)
    const reach = Math.max(leaderTwigReach(base) / sine, 1e-4)
    const up = y - base
    const along = radial * sine + up * cosine
    const on = clamp(along, 0, reach)
    const across = radial * cosine - up * sine
    distance = Math.min(distance, Math.hypot(across, along - on, lateral) - thickness * (1 - 0.5 * on / reach))
  }
  return distance
}
/** How thick the trunk is at the height `y`, tapering from the lowest whorl up. */
export function trunkRadius(y: number) {
  return trunk.radius + (trunk.tip - trunk.radius) * clamp((y - firWhorls[0].height) / (trunk.top - firWhorls[0].height))
}
/** The distance from a point to the trunk, from the snow up into the leader, in radii of the orb, negative inside it. */
export function trunkDistance([x, y, z]: readonly [number, number, number]) {
  return Math.max(Math.hypot(x, z) - trunkRadius(y), Math.abs(y - (trunk.top + trunk.bottom) / 2) - (trunk.top - trunk.bottom) / 2)
}
/** How far a point `out` from the trunk’s axis and at the height `y` lies from the box the needles of the whorl `index` fill, round the trunk’s axis and between the heights they reach, which they lie no nearer than. */
const whorlBox = (index: number, out: number, y: number) => {
  const {down, out: reach, up} = firExtent().reaches[index]
  const {height} = firWhorls[index]
  return Math.hypot(Math.max(0, out - reach), Math.max(0, height - down - y, y - height - up))
}
/**
 * The distance from a point to the fir’s needles and its trunk, in radii of the orb, negative inside them, by every whorl; the twigs grow sparse toward their tips, so something may brush the outline without seeming to stick into the tree.
 * It is an estimate: of each whorl, it looks at the branch whose share of the turn round the trunk the point lies in, and of its twigs at the one whose place along the stem lies nearest, so near the edge of that share or beyond the tip of a short twig beside a longer one, it may claim a little more room than there is. The march then lands among the needles, which are thicker than that, so they show no gaps. The shader looks at fewer whorls, see {@link culledFirDistance}.
 */
export function firDistance(point: readonly [number, number, number]) {
  const [x, y, z] = point
  const out = Math.hypot(x, z)
  let distance = Math.min(trunkDistance(point), leaderDistance(point))
  for (const [index, whorl] of firWhorls.entries()) {
    // A whorl’s needles are no nearer than the box they fill, so one whose box lies further off than the needles found so far, or off at all from a point among them, can’t be nearer.
    if (whorlBox(index, out, y) <= Math.max(distance, 0)) {
      distance = Math.min(distance, whorlDistance(whorl, x, y, z))
    }
  }
  return distance
}
/** how near the cylinder the leader’s twigs fill a point must come before the shader looks at them rather than at the cylinder */
export const leaderNear = 0.02
/** how far beyond the heights its needles reach the shader looks at a whorl’s needles, so it has found them well before the march comes within a pixel of them */
export const whorlMargin = 0.004
/**
 * The fir’s field as `FirTreeOrbContents` marches it on the GPU, line by line: the distance to the needles it looks at and how far the march may step without reaching needles it didn’t look at.
 * Only the needles of two whorls can reach within {@link whorlMargin} of the point’s height, by the furthest any whorl’s needles reach up and down, which {@link firExtent} makes sure of: the lowest whose branches may reach up to it, which it looks at, and the next, which it looks at where any whorl’s branches might reach down to it, and the leader only near the cylinder its twigs fill. The next whorl down and the next one up left out are no nearer than the box their needles fill, those beyond them no nearer than the slabs of height any whorl’s needles reach and the cone round all of them, and the leader no nearer than its cylinder.
 * Looking at whorls as far as any whorl’s needles reach rather than their own keeps the gaps between those it looks at narrow: there, a whorl left out can only bound the march by its box, which would hold it back for long.
 */
export function culledFirDistance(point: readonly [number, number, number]) {
  const [x, y, z] = point
  const {count, lowest, spacing, stray} = whorlRows
  const {cone, down, up} = firExtent()
  const out = Math.hypot(x, z)
  const level = clamp(Math.ceil((y - lowest - up - stray - whorlMargin) / spacing), 0, count - 1)
  const both = level + 1 < count && y > (level + 1) * spacing + lowest - down - stray - whorlMargin
  let distance = whorlDistance(firWhorls[level], x, y, z)
  if (both) {
    distance = Math.min(distance, whorlDistance(firWhorls[level + 1], x, y, z))
  }
  const higher = level + (both ? 2 : 1)
  const boxes = Math.min(level >= 1 ? whorlBox(level - 1, out, y) : 1e3, higher < count ? whorlBox(higher, out, y) : 1e3)
  const heightOf = (index: number) => firWhorls[clamp(index, 0, count - 1)].height
  const furtherBelow = level >= 2 ? y - heightOf(level - 2) - up : 1e3
  const furtherAbove = higher + 1 < count ? heightOf(higher + 1) - down - y : 1e3
  const envelope = (out - (cone.apex - y) * cone.slope) / Math.hypot(1, cone.slope)
  const leaderGap = Math.max(out - firLeader.reach - firLeader.thickness, leaderBottom - firLeader.thickness - y)
  const nearLeader = leaderGap < leaderNear
  if (nearLeader) {
    distance = Math.min(distance, leaderDistance(point))
  }
  return {
    distance: Math.min(distance, trunkDistance(point)),
    bound: Math.min(boxes, Math.max(Math.min(furtherBelow, furtherAbove), envelope), nearLeader ? 1e3 : leaderGap),
  }
}
let extent: FirExtent | undefined
/**
 * How far the branches reach up and down from their whorl’s height and the cone round all of them, found the first time the shader or a test asks, from every branch’s stem and every twig of its blades.
 * Along a stem and along a twig, the height is a parabola opening down, highest at its vertex or an end and lowest at an end, and the needles reach out furthest at the twig’s tip, so a few points of each tell.
 */
export function firExtent() {
  if (extent) {
    return extent
  }
  const {angle, bend, lift, spacing, start, thickness} = firTwigs
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
  const apex = firOutline.top + 0.04
  let slope = 0
  const reaches: Array<WhorlReach> = []
  /** Takes in a point the needles of the latest whorl reach, `out` from the trunk’s axis and `y` above its height, the needles standing `half` round it. */
  const reachTo = (whorl: FirWhorl, out: number, y: number, half: number) => {
    const reach = reaches.at(-1)!
    reach.up = Math.max(reach.up, y + half)
    reach.down = Math.max(reach.down, half - y)
    reach.out = Math.max(reach.out, out + half)
    slope = Math.max(slope, (out + half) / Math.max(apex - whorl.height - y - half, 1e-3))
  }
  for (const whorl of firWhorls) {
    reaches.push({
      out: 0,
      up: 0,
      down: 0,
    })
    for (let index = whorl.first; index < whorl.first + whorl.branches; index++) {
      const branch = firBranches()[index]
      const stemAt = (along: number) => whorl.rise * along - branch.sag * along * along
      for (const along of [0, branch.length / 4, branch.length / 2, branch.length * 3 / 4, branch.length, clamp(whorl.rise / (2 * branch.sag), 0, branch.length)]) {
        reachTo(whorl, along, stemAt(along), firStem.base)
      }
      for (const [bladeIndex, blade] of [firBlades.lower, firBlades.lower, firBlades.upper, firBlades.upper].entries()) {
        const [bladeCosine, bladeSine] = [Math.cos(blade.elevation), Math.sin(blade.elevation)]
        const offset = branch.stagger + spacing * bladeIndex / 4
        for (let station = Math.ceil((start * branch.length - offset) / spacing); station * spacing + offset <= branch.length; station++) {
          const base = station * spacing + offset
          const reach = twigReach(branch, whorl.room, base, blade) * (twigLengths[0] + twigLengths[1] * twigVariety(index, bladeIndex, station)) / sine
          // the twig’s middle, `on` out along it, out along its blade and bent up and down across it
          const heightAt = (on: number) => stemAt(base + on * cosine) + on * sine * bladeSine + (lift - bend * on) * on * bladeCosine ** 2
          const rising = (whorl.rise - 2 * branch.sag * base) * cosine + sine * bladeSine + lift * bladeCosine ** 2
          const curving = branch.sag * cosine ** 2 + bend * bladeCosine ** 2
          for (const on of [0, reach / 2, reach, clamp(rising / (2 * curving), 0, reach)]) {
            reachTo(whorl, Math.hypot(base + on * cosine, on * sine * bladeCosine), heightAt(on), thickness)
          }
        }
      }
    }
  }
  // the tips of the leader’s twigs, from the middle whorl to the top
  for (let base = leaderBottom; base <= firOutline.top; base += firLeader.spacing) {
    const out = leaderTwigReach(base) + firLeader.thickness
    slope = Math.max(slope, out / Math.max(apex - base - out / Math.tan(firLeader.angle), 1e-3))
  }
  extent = {
    up: Math.max(...reaches.map(reach => reach.up)),
    down: Math.max(...reaches.map(reach => reach.down)),
    cone: {
      apex,
      slope,
    },
    reaches,
  }
  return extent
}
/** The point at height `y` and turn `angle`, `out` radii from the trunk’s axis. */
const around = (y: number, angle: number, out: number) => [Math.cos(angle) * out, y, Math.sin(angle) * out] as const
/** The whorl whose branches lie nearest the height `y` out toward their tips. */
const whorlNear = (y: number) => {
  const distances = firWhorls.map((whorl, index) => Math.abs(whorl.height - grown('droop', index) * 0.5 - y))
  return firWhorls[distances.indexOf(Math.min(...distances))]
}
/** The point on the stem of the branch of `whorl` nearest the turn `angle`, `share` of the way out along it. */
const onBranch = (whorl: FirWhorl, angle: number, share: number) => {
  const sector = Math.PI * 2 / whorl.branches
  const place = Math.round((angle - whorl.phase) / sector)
  const branch = firBranches()[whorl.first + place - Math.floor(place / whorl.branches) * whorl.branches]
  const along = branch.length * share
  return [branch.direction[0] * along, whorl.height + whorl.rise * along - branch.sag * along * along, branch.direction[1] * along] as const
}
/** The fairy lights, evenly spaced along the string as it winds up round the tree, each laid on top of the branch it passes, near its tip. */
const layFairyLights = (): ReadonlyArray<FairyLight> => {
  const {bottom, count, perch, top, turns} = lightString
  // The string’s path round the outline in fine steps, which the bulbs are spaced evenly along.
  const samples = 2000
  const path = Array.from({length: samples + 1}, (_, index) => {
    const t = index / samples
    const y = bottom + (top - bottom) * t
    return [y, Math.PI * 2 * turns * t + 0.4, outlineRadius(y)] as const
  })
  const lengths = [0]
  for (let index = 1; index < path.length; index++) {
    const [a, b] = [around(...path[index - 1]), around(...path[index])]
    lengths.push(lengths[index - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]))
  }
  const total = lengths.at(-1)!
  return Array.from({length: count}, (_, index) => {
    const wanted = total * (index + 0.5) / count
    const [y, angle] = path[lengths.findIndex(length => length >= wanted)]
    // On the branch the string passes, two thirds to four fifths of the way out, lowered onto its needles: by as far as they still lie below, which never lowers it past them.
    const position = onBranch(whorlNear(y), angle, 0.68 + 0.12 * hash(index, 4))
    let lift = 0.03
    for (let gap = firDistance([position[0], position[1] + lift, position[2]]) - perch; gap > 1e-4 && lift > -0.02; gap = firDistance([position[0], position[1] + lift, position[2]]) - perch) {
      lift -= gap
    }
    return {
      position: [position[0], position[1] + lift, position[2]],
      color: bulbColors[index % bulbColors.length],
      phase: hash(index, 1),
      rate: 0.7 + hash(index, 2) * 1.6,
    }
  })
}
/** how far a hanging bauble keeps clear of the needles, less than nothing, so the tips of their twigs brush it */
export const hangingClearance = -0.004
/** how much of a nestled bauble’s radius sinks in among the needles of the branches beside it */
export const nestledSink = 0.3
/** Whether a bauble of `radius` at `position` keeps `margin` clear of the needles. */
const clearOfNeedles = (position: readonly [number, number, number], radius: number, margin: number) => firDistance(position) >= radius + margin
/** The baubles: one hanging from every fourth branch of each whorl from the third to the third highest, never two on neighboring branches where the round closes, smaller further up, each on a hook from the tip of its branch, lowered until it hangs clear of the needles, or pushed out where the whorl below is in the way. */
const layHanging = (): ReadonlyArray<Omit<Bauble, 'color' | 'metallic'>> => firWhorls.flatMap((whorl, index) => (index < 2 || index >= firWhorls.length - 2 ? [] : (() => {
  const baseRadius = 0.034 - index * 0.0018
  return Array.from({length: whorl.branches}, (_, place) => place).filter(place => (place + index) % 4 === 0 && place <= whorl.branches - 4 + index % 4).map(place => {
    // a little larger or smaller than the others of its whorl
    const radius = baseRadius * (0.85 + hash(place, index + 7) * 0.3)
    const branch = firBranches()[whorl.first + place]
    const along = branch.length * 0.95
    const stem = whorl.height + whorl.rise * along - branch.sag * along * along
    const angle = Math.atan2(branch.direction[1], branch.direction[0])
    const hung = stem - radius - 0.02
    // Down on a longer hook first, out along the branch only where the whorl below is in the way.
    let position = around(hung, angle, along)
    for (let step = 0; !clearOfNeedles(position, radius, hangingClearance); step++) {
      const lower = around(hung - step * 0.002, angle, along)
      position = clearOfNeedles(lower, radius, hangingClearance) ? lower : around(hung, angle, along + step * 0.002)
    }
    return {
      position,
      radius,
      hook: stem - position[1] - radius * 0.9,
    }
  })
})()))
/** Small baubles nestled in among the needles, in the gaps between the branches of each whorl, where nothing could hang: each slid out from the trunk over the whorl’s branches until only part of it sinks in among the twigs beside it. */
const layNestled = (): ReadonlyArray<Omit<Bauble, 'color' | 'metallic'>> => firWhorls.flatMap((whorl, index) => {
  const count = [2, 3, 2, 2, 2, 2, 2, 1, 1, 0, 0][index] ?? 0
  const radius = 0.029 - index * 0.0018
  // the bend of the whorl’s stems, on average
  const sag = firBranches().slice(whorl.first, whorl.first + whorl.branches).reduce((sum, branch) => sum + branch.sag, 0) / whorl.branches
  return Array.from({length: count}, (_, place) => {
    // between two branches, spread round the whorl and turned on from whorl to whorl
    const gap = Math.floor(whorl.branches * (place + index * 0.37) / count) + 0.5
    const angle = whorl.phase + gap * Math.PI * 2 / whorl.branches
    const at = (out: number) => around(whorl.height + whorl.rise * out - sag * out * out + radius * (1 - nestledSink), angle, out)
    let out = 0.05
    while (!clearOfNeedles(at(out), radius, -radius * nestledSink)) {
      out += 0.002
    }
    return {
      position: at(out),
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
/** the turn of the gap after the branch `place` of the lowest whorl */
const lowGap = (place: number) => firWhorls[0].phase + (place + 0.5) * Math.PI * 2 / firWhorls[0].branches
/** The presents round the foot of the tree, peeking out from under the lowest branches. */
const layPresents = (): ReadonlyArray<Present> => [
  present(lowGap(1), 0.47, [0.06, 0.05, 0.055], 0.5, christmasColors.red, christmasColors.gold),
  present(lowGap(4), 0.5, [0.05, 0.04, 0.065], -0.3, christmasColors.snow, christmasColors.red),
  present(lowGap(5) + 0.1, 0.42, [0.04, 0.032, 0.04], 0.9, christmasColors.gold, christmasColors.red),
  present(lowGap(7), 0.48, [0.058, 0.052, 0.05], 0.2, christmasColors.blue, christmasColors.silver),
  present(lowGap(9), 0.47, [0.048, 0.04, 0.052], -0.7, christmasColors.burgundy, christmasColors.gold),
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
