import type {PartyOffset} from '../lib/partySite.ts'

/** a note of the tune the lights keep time with */
export type LightsNote = {
  /** seconds after the burst that it sounds */
  at: number
  frequency: number
  /** seconds it is held */
  length: number
}
/** a spark of glitter, or a flash of light, that the string of lights throws off as it bursts out, as the star crowns the tree or as it vanishes back into the origin */
export type LightsSpark = {
  /** how far above its point on the path it is thrown off, in meters, like round the star rather than where it sits */
  above: number
  /** seconds after the burst that it is thrown off */
  delay: number
  /** whether it is a flash: a soft burst of light that swells and fades where it is, rather than a spark that flies */
  flash: boolean
  /** how strongly it is pulled down, in m/s², glitter falling and the motes the string dissolves into rising, where negative */
  gravity: number
  /** which of the sparks’ colors it takes, 0–1: gold below 0.3, then red, green, blue and warm white */
  hue: number
  /** seconds it flies and twinkles before it is gone */
  life: number
  /** sets its twinkle apart from the others’ */
  phase: number
  /** its size, in meters */
  size: number
  /** where it is thrown off, as a distance along the string’s path, which lies wherever the tree stands and turns by then */
  spawn: number
  /** how fast it is thrown off, along the wall, up and out into the room, in m/s */
  velocity: PartyOffset
}

/** seconds a quarter note lasts in the tune, a brisk 150 beats a minute */
export const quarter = 0.2
/** seconds after the burst that the tune sets in, just after the pop it bursts out with */
export const songStart = 0.1
/** the chorus of “Jingle Bells” in C, as quarter notes after the tune sets in, quarter notes held and hertz: “Jin-gle bells, jin-gle bells, jin-gle all the way” */
const chorus: ReadonlyArray<readonly [beat: number, beats: number, frequency: number]> = [
  [0, 1, 659.25],
  [1, 1, 659.25],
  [2, 2, 659.25],
  [4, 1, 659.25],
  [5, 1, 659.25],
  [6, 2, 659.25],
  [8, 1, 659.25],
  [9, 1, 783.99],
  [10, 1.5, 523.25],
  [11.5, 0.5, 587.33],
  [12, 4, 659.25],
]
/** the tune the lights keep time with, which `jingleBells` plays */
export const jingleBellsTune: ReadonlyArray<LightsNote> = chorus.map(([beat, beats, frequency]) => ({
  at: songStart + beat * quarter,
  length: beats * quarter,
  frequency,
}))
/**
 * When the string of lights does what, in seconds after the burst: the star leads it out of the origin and winds it up round the tree while “Jin-gle bells, jin-gle bells” plays, crowns the tree on the downbeat of “jin-gle all the way”, and the long “way” lights the whole tree up; a beat into it, the tree dissolves into glitter from its foot up, and the star bursts as the note ends.
 */
export const lightsTiming = {
  /** when the star sets out of the origin and when it crowns the tree */
  winding: [0.02, songStart + 8 * quarter],
  /** when the long last note sets in, which lights the whole tree up */
  glowing: songStart + 12 * quarter,
  /** when the tree starts dissolving at its foot, a beat into the long last note, and when that reaches the star, which bursts as the note ends */
  dissolving: [songStart + 13 * quarter, songStart + 16 * quarter],
} as const
/**
 * The cone the string of lights winds round, from its foot up to the star, like a tree made of nothing but a spiral of fairy lights, in meters from the origin: its axis stands upright a little in front of the origin, so the string winds round the portal it bursts out of, and the result of a fusion, which comes down right under its portal, lands under the tree like a present.
 */
export const lightTree = {
  /** how far out into the room from the origin its axis stands */
  axis: 0.15,
  /** how high its foot lies, below the origin, unless that is too close to the floor */
  base: -0.95,
  /** how high its last turn ends */
  top: 0.72,
  /** how wide it is at its foot */
  radius: 0.78,
  /** how wide its last turn is */
  tip: 0.07,
  /** how many times the string winds round it */
  turns: 4.75,
  /** how many of its turns it takes to gather pace in its climb, which lays its first round the foot almost level */
  ring: 0.6,
  /** how far the string runs on up from its last turn to where the star sits, on the axis */
  crown: 0.1,
  /** how far its foot stays above the floor, at least, where the floor lies higher than its foot otherwise would */
  clearance: 0.25,
  /** how fast it turns round its axis once the star crowns it, in radians a second, the way that makes its spiral seem to rise */
  spin: 0.8,
} as const
/** how far apart the bulbs sit along the string, in meters */
export const bulbSpacing = 0.14
/** how far apart the samples of the string’s path lie along it, in meters, between which it runs straight */
export const pathStep = 0.025
/** how fast the flash of light that runs down the string as the star crowns the tree travels, in m/s */
export const waveSpeed = 24
/** the radius of the star at the head of the string, in meters */
export const starRadius = 0.12
/** how far a bulb’s glow reaches from where it sits on the string, in meters */
export const bulbReach = 0.18

type Point = readonly [number, number, number]
const lerp = (from: Point, to: Point, share: number): Point => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share]
const distance = (from: Point, to: Point) => Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])
const smoothstep = (value: number) => {
  const share = Math.min(1, Math.max(0, value))
  return share * share * (3 - 2 * share)
}
/** How far up the tree the string has climbed by `share` of its way round it, from 0 to 1: it rises slowly at first and only gathers pace over its first turn, which lies round the tree’s foot as a whole ring, then climbs steadily. */
function climb(share: number) {
  const ring = lightTree.ring / lightTree.turns
  const pace = 1 / (1 - ring / 2)
  return pace * (share < ring ? share * share / (2 * ring) : share - ring / 2)
}
/** where the string winds round the tree, from the start of its first turn at the tree’s foot on its left at 0, from where it runs round the front first, to the end of its last at 1 */
function turnPoint(share: number): Point {
  const {axis, base, radius, tip, top, turns} = lightTree
  const angle = (share * turns - 0.25) * Math.PI * 2
  share = climb(share)
  const width = radius + (tip - radius) * share
  return [width * Math.sin(angle), base + (top - base) * share, axis + width * Math.cos(angle)]
}
/** where the string runs from the origin to the tree’s foot, at 0 to 1: out of the origin down to the left, swinging round into the first turn the way it runs on */
function leadPoint(share: number): Point {
  const {axis, base, radius} = lightTree
  const controls: ReadonlyArray<Point> = [[0, 0, 0], [-0.3, -0.35, 0.05], [-radius, base + 0.05, axis - 0.35], [-radius, base, axis]]
  const rest = 1 - share
  const weights = [rest ** 3, 3 * rest * rest * share, 3 * rest * share * share, share ** 3]
  return [0, 1, 2].map(axisIndex => controls.reduce((sum, control, index) => sum + control[axisIndex] * weights[index], 0)) as unknown as Point
}
/**
 * The path the string of lights follows, which its star leads it along out of the origin: from the origin down to the tree’s foot, its lead, then round and round the tree up to where the star sits, as samples {@link pathStep} apart along it.
 * Every sample holds where it lies, along the wall, up and out into the room from the origin, and how much it belongs to the tree rather than to the origin, from 0 at the origin to 1 from the tree’s foot on: as much as it does, it turns with the tree and rises with it over a high floor.
 */
function layOutPath() {
  const dense: Array<Point> = []
  const leadSteps = 800
  const turnSteps = 12_000
  for (let step = 0; step <= leadSteps; step++) {
    dense.push(leadPoint(step / leadSteps))
  }
  for (let step = 1; step <= turnSteps; step++) {
    dense.push(turnPoint(step / turnSteps))
  }
  const last = turnPoint(1)
  const seat: Point = [0, lightTree.top + lightTree.crown, lightTree.axis]
  for (let step = 1; step <= 40; step++) {
    dense.push(lerp(last, seat, step / 40))
  }
  const lengths = [0]
  for (let index = 1; index < dense.length; index++) {
    lengths.push(lengths[index - 1] + distance(dense[index - 1], dense[index]))
  }
  const lead = lengths[leadSteps]
  const length = lengths.at(-1)!
  const count = Math.floor(length / pathStep) + 1
  const samples = new Float32Array(count * 4)
  let cursor = 0
  for (let index = 0; index < count; index++) {
    const at = index * pathStep
    while (cursor < dense.length - 2 && lengths[cursor + 1] < at) {
      cursor++
    }
    const share = Math.min(1, (at - lengths[cursor]) / Math.max(1e-9, lengths[cursor + 1] - lengths[cursor]))
    samples.set([...lerp(dense[cursor], dense[cursor + 1], share), smoothstep(at / lead)], index * 4)
  }
  return {
    lead,
    // Up to the last sample, so nothing ever reads past it.
    length: (count - 1) * pathStep,
    samples,
  }
}
const path = layOutPath()
/** the samples of the string’s path, see {@link layOutPath}, four numbers each */
export const pathSamples: Float32Array = path.samples
/** how long the string’s path is, from the origin to where the star sits, in meters */
export const pathLength = path.length
/** how long the string’s lead from the origin to the tree’s foot is, in meters */
export const leadLength = path.lead
/** how many bulbs the string holds behind its star, from just behind it all the way down its lead to just short of the origin, so they flow out of it and back into it */
export const bulbCount = Math.floor((pathLength - bulbSpacing / 2) / bulbSpacing)

/** How far the tree rises over a floor `floor` meters below the origin (negative), so its foot keeps clear of it. */
export function treeLift(floor: number) {
  return Math.max(0, floor + lightTree.clearance - lightTree.base)
}

/** How far the tree has turned round its axis `seconds` after the burst, in radians: not at all until the star crowns it, then easing into its spin. */
export function treeSpin(seconds: number) {
  const since = Math.max(0, seconds - lightsTiming.winding[1])
  return lightTree.spin * (since - (1 - Math.exp(-3 * since)) / 3)
}
/** How fast the tree turns round its axis `seconds` after the burst, in radians a second, as {@link treeSpin} turns it. */
export function treeTurning(seconds: number) {
  const since = Math.max(0, seconds - lightsTiming.winding[1])
  return lightTree.spin * (1 - Math.exp(-3 * since))
}

/** How far along its path the star at the head of the string is `seconds` after the burst, in meters: it shoots out of the origin and slows down as it winds up round the tree, crowns it and stays there until it bursts. */
export function headDistance(seconds: number) {
  const [windFrom, windTo] = lightsTiming.winding
  const winding = Math.min(1, Math.max(0, (seconds - windFrom) / (windTo - windFrom)))
  return pathLength * (1 - (1 - winding) ** 2)
}

/** how much later than the front rising up the tree a point of the string dissolves at most, in seconds, so the string breaks up unevenly rather than in rings */
export const dissolveJitter = 0.16
/** the waves along the string, as how many radians they turn every meter and where they start, that tell how much later than the front each point of it dissolves */
export const dissolveWaves = [[23.3, 0], [9.1, 2]] as const
/** where the front of the dissolve lies on the way from the tree’s foot to the star, from 0 to 1, at the height `up` above the origin, unlifted, as the path’s samples have it */
export const dissolveHeight = (up: number) => Math.min(1, Math.max(0, (up - lightTree.base) / (lightTree.top + lightTree.crown - lightTree.base)))
/**
 * Seconds after the burst that the point of the string `along` meters from the origin dissolves: a front rises up the tree from its foot to just below the star, which each point dissolves up to {@link dissolveJitter} after, by waves along the string, so it burns away in pieces; the lead dissolves at the heights it runs through, like the tree.
 * `WindingLights` dissolves the string the same way on the GPU.
 */
export function dissolution(along: number) {
  const [from, to] = lightsTiming.dissolving
  const [, up] = pathPoint(along)
  const lateness = dissolveWaves.reduce((sum, [rate, start]) => sum + Math.sin(along * rate + start) / 4, 0.5)
  return from + dissolveHeight(up) * (to - from - dissolveJitter) + lateness * dissolveJitter
}

/** Seconds after the burst that the point `behind` meters behind the string’s star comes out of the origin, as the star winds the string out. */
export function emergence(behind: number) {
  const [windFrom, windTo] = lightsTiming.winding
  return windFrom + (1 - Math.sqrt(Math.max(0, 1 - behind / pathLength))) * (windTo - windFrom)
}

/** Where the path lies `along` meters from the origin, as its samples have it, and how much of it belongs to the tree. */
export function pathPoint(along: number): readonly [number, number, number, number] {
  const position = Math.min(Math.max(0, along) / pathStep, pathSamples.length / 4 - 1.001)
  const index = Math.floor(position)
  const share = position - index
  const at = (offset: number) => pathSamples[index * 4 + offset] + (pathSamples[(index + 1) * 4 + offset] - pathSamples[index * 4 + offset]) * share
  return [at(0), at(1), at(2), at(3)]
}

/**
 * Where the point `along` meters from the origin along the string’s path lies once the tree has turned by `spin` radians, over a floor `floor` meters below the origin: as much as it belongs to the tree, it turns round the tree’s axis with it and rises with it over a high floor.
 * `WindingLights` lays it out the same way on the GPU.
 */
export function stringPoint(along: number, spin: number, floor: number): PartyOffset {
  const [side, up, out, tree] = pathPoint(along)
  const turn = spin * tree
  const fromAxis = out - lightTree.axis
  return [side * Math.cos(turn) - fromAxis * Math.sin(turn), up + treeLift(floor) * tree, side * Math.sin(turn) + fromAxis * Math.cos(turn) + lightTree.axis]
}

/** how strongly glitter is pulled down, in m/s², how strongly the motes the string dissolves into are buoyed up, and how fast the air slows either, a rate per second: they are light */
export const sparkFall = {
  gravity: 1.6,
  buoyancy: 0.45,
  drag: 2.6,
} as const

/**
 * Where a spark lies `seconds` after it was thrown off, over a floor `floor` meters below the origin: thrown off from where its path lay then, it is slowed by the air at once and sinks, or rises, ever faster, never below the floor.
 * `WindingLights` flies them the same way on the GPU.
 */
export function sparkOffset({above, delay, gravity, size, spawn, velocity}: LightsSpark, seconds: number, floor: number): PartyOffset {
  const since = Math.max(0, seconds)
  const [along, up, out] = stringPoint(spawn, treeSpin(delay), floor)
  const flown = (1 - Math.exp(-sparkFall.drag * since)) / sparkFall.drag
  return [along + velocity[0] * flown, Math.max(floor + size / 2, up + above + velocity[1] * flown - gravity / 2 * since * since), out + velocity[2] * flown]
}

const goldenRatio = (Math.sqrt(5) - 1) / 2
/** deterministic, evenly spread pseudo-random fractions */
const sequence = (index: number, seed: number) => (index * goldenRatio + seed) % 1
const between = (index: number, seed: number, low: number, high: number) => low + sequence(index, seed) * (high - low)
/** deterministic pseudo-random fractions without any order among them */
const scramble = (index: number, seed: number) => {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43_758.5453
  return value - Math.floor(value)
}
/** `count` sparks bursting out all round from the point of the path `spawn` meters along it at `delay`, out of the wall’s plane and a little into the room */
function burst(count: number, spawn: number, above: number, delay: number, speed: readonly [number, number], seed: number) {
  return Array.from({length: count}, (_, index): LightsSpark => {
    // Evenly round, each a little off, and their speeds scrambled, so they fly out every which way rather than in arms.
    const angle = (index + scramble(index, seed) * 0.8) / count * Math.PI * 2
    const fast = speed[0] + scramble(index, seed + 0.5) * (speed[1] - speed[0])
    return {
      flash: false,
      above,
      spawn,
      delay: delay + scramble(index, seed + 0.31) * 0.05,
      gravity: sparkFall.gravity,
      life: 0.7 + scramble(index, seed + 0.53) * 0.55,
      velocity: [Math.cos(angle) * fast, Math.sin(angle) * fast + 0.3, 0.2 + scramble(index, seed + 0.71) * 0.9],
      size: 0.06 + scramble(index, seed + 0.13) * 0.05,
      hue: scramble(index, seed + 0.47),
      phase: scramble(index, seed + 0.89) * Math.PI * 2,
    }
  })
}
/** A flash `above` meters over the point of the path `spawn` meters along it, at `delay`, `size` meters wide at its widest. */
const flash = (spawn: number, above: number, delay: number, size: number, life: number): LightsSpark => ({
  flash: true,
  above,
  spawn,
  delay,
  gravity: 0,
  life,
  velocity: [0, 0, 0],
  size,
  hue: 0,
  phase: 0,
})
/** How fast a mote leaves the point of the string `along` meters from the origin as it dissolves there at `moment`, in m/s: carried round by the turning tree, as much as it belongs to it, and thrown `outward` away from its axis and `upward`. */
function peelOff(along: number, moment: number, outward: number, upward: number): PartyOffset {
  const [side, , out] = stringPoint(along, treeSpin(moment), -Infinity)
  const fromAxis = out - lightTree.axis
  const radius = Math.max(1e-6, Math.hypot(side, fromAxis))
  const turning = treeTurning(moment) * pathPoint(along)[3]
  return [side / radius * outward - fromAxis * turning, upward, fromAxis / radius * outward + side * turning]
}
/** How far behind the star along the string the bulb `index` sits, in meters, the first just behind it. */
export const bulbBehind = (index: number) => (index + 1) * bulbSpacing
/** the colors of the bulbs along the string, one after another, as the hues of the sparks that match them: red, amber, green and blue */
export const bulbSparkHues = [0.4, 0.15, 0.6, 0.78] as const
const [windFrom, windTo] = lightsTiming.winding
const [, burstAt] = lightsTiming.dissolving
const trailCount = 44
const glitterCount = 48
/** how many motes every bulb bursts into as it dissolves */
const motesPerBulb = 3
/**
 * Every spark and flash of the show: a flash and a burst of sparks as the string pops out of the origin, glitter the star sheds as it winds the string up round the tree, a flash and a burst as it crowns the tree, glitter as it all lights up, the motes of their colors the bulbs burst into and the gold dust the wire burns into as the tree dissolves, and a flash and a burst as the star bursts last.
 */
export const lightsSparks: ReadonlyArray<LightsSpark> = [
  flash(0, 0, 0, 0.55, 0.35),
  ...burst(16, 0, 0, 0.01, [1.6, 2.6], 0.11),
  ...Array.from({length: trailCount}, (_, index): LightsSpark => {
    // Evenly over the star’s way up, never quite at its start or its end.
    const delay = windFrom + (index + 0.5) / trailCount * (windTo - windFrom) * 0.96
    const angle = sequence(index * 3, 0.27) * Math.PI * 2
    const fast = between(index * 5, 0.61, 0.15, 0.55)
    return {
      flash: false,
      above: 0,
      spawn: headDistance(delay),
      delay,
      gravity: sparkFall.gravity,
      life: between(index * 7, 0.19, 0.55, 1.1),
      velocity: [Math.cos(angle) * fast, Math.sin(angle) * fast, between(index * 11, 0.83, -0.2, 0.3)],
      size: between(index * 13, 0.37, 0.04, 0.07),
      hue: sequence(index * 17, 0.07) * 0.3,
      phase: sequence(index * 19, 0.43) * Math.PI * 2,
    }
  }),
  flash(pathLength, starRadius, windTo, 0.7, 0.45),
  ...burst(26, pathLength, starRadius, windTo, [0.5, 2], 0.37),
  // glitter twinkling off the whole tree as it lights up
  ...Array.from({length: glitterCount}, (_, index): LightsSpark => {
    const angle = sequence(index * 3, 0.57) * Math.PI * 2
    const fast = between(index * 5, 0.29, 0.2, 0.7)
    return {
      flash: false,
      above: 0,
      spawn: leadLength + (index + 0.5) / glitterCount * (pathLength - leadLength),
      delay: lightsTiming.glowing + between(index * 7, 0.41, 0, 0.18),
      gravity: sparkFall.gravity,
      life: between(index * 11, 0.13, 0.7, 1.2),
      velocity: [Math.cos(angle) * fast, Math.sin(angle) * fast + 0.2, between(index * 13, 0.77, 0, 0.5)],
      size: between(index * 17, 0.91, 0.05, 0.09),
      hue: sequence(index * 19, 0.23),
      phase: sequence(index * 23, 0.61) * Math.PI * 2,
    }
  }),
  // Every bulb bursts into motes of its color as it dissolves, which peel off the turning tree and float up, each a little its own way.
  ...Array.from({length: bulbCount * motesPerBulb}, (_, index): LightsSpark => {
    const bulb = Math.floor(index / motesPerBulb)
    const along = pathLength - bulbBehind(bulb)
    const moment = dissolution(along)
    const [side, up, out] = peelOff(along, moment, between(index * 3, 0.17, 0.15, 0.55), between(index * 5, 0.53, 0.05, 0.4))
    const angle = scramble(index, 0.29) * Math.PI * 2
    return {
      flash: false,
      above: 0.05,
      spawn: along,
      delay: moment + scramble(index, 0.61) * 0.05,
      gravity: -sparkFall.buoyancy,
      life: between(index * 7, 0.33, 0.6, 1.05),
      velocity: [side + Math.cos(angle) * 0.18, up, out + Math.sin(angle) * 0.18],
      size: between(index * 11, 0.71, 0.035, 0.06),
      hue: bulbSparkHues[bulb % bulbSparkHues.length],
      phase: scramble(index, 0.83) * Math.PI * 2,
    }
  }),
  // The wire burns into fine gold and white dust between the bulbs.
  ...Array.from({length: bulbCount + 1}, (_, index): LightsSpark => {
    const along = pathLength - (index + 0.5) * bulbSpacing
    const moment = dissolution(along)
    const [side, up, out] = peelOff(along, moment, between(index * 3, 0.47, 0.05, 0.25), between(index * 5, 0.11, 0, 0.2))
    return {
      flash: false,
      above: 0,
      spawn: along,
      delay: moment,
      gravity: -sparkFall.buoyancy * 0.6,
      life: between(index * 7, 0.67, 0.4, 0.75),
      velocity: [side, up, out],
      size: between(index * 11, 0.29, 0.022, 0.035),
      hue: scramble(index, 0.37) < 0.6 ? 0.1 : 0.95,
      phase: scramble(index, 0.59) * Math.PI * 2,
    }
  }),
  // The star bursts last, as the long last note ends, a moment after its flash, so it bursts out of the light.
  flash(pathLength, starRadius, burstAt - 0.02, 1, 0.5),
  ...burst(40, pathLength, starRadius, burstAt, [0.6, 2.6], 0.73),
]

/** seconds until the last spark of the show is gone */
export const lightsDone = Math.max(burstAt, ...lightsSparks.map(({delay, life}) => delay + life))
