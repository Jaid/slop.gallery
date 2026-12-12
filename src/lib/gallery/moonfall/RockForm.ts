import type {Vec3} from '../types.ts'
import type StableRandom from 'stable-random'
import type {Vector3} from 'three/webgpu'

import {simplex3d} from 'math/noise'

/** a flat a rock broke or wore along: the way it faces, of unit length, and how far from the rock’s middle it lies, in meters */
type Facet = {
  distance: number
  normal: Vec3
}
/** a hollow knocked out of a rock: the way it lies from the rock’s middle, of unit length, how deep it goes, as a share of the rock’s reach there, and how wide it is, in radians from its middle to where it has all but run out */
type Dent = {
  depth: number
  direction: Vec3
  width: number
}
/** what shapes a rock’s surface round its middle, see {@link RockForm} */
type Build = {
  /** how far the ellipsoid round its block reaches up, in meters: less than down, so its top is rounder than the flat it lies on */
  crown: number
  dents: ReadonlyArray<Dent>
  /** its flats, the one it lies on first */
  facets: ReadonlyArray<Facet>
  /** how far the ellipsoid round its block reaches along x, down and along z, in meters */
  lump: Vec3
  /** how far the ellipsoid’s lumps move its skin in and out, as a share of its reach */
  lumpiness: number
  /** where in the noise its lumps and its uneven skin are read, so no two rocks share them */
  offset: Vec3
  /** how far its uneven skin moves in and out, as a share of its reach */
  roughness: number
  /** how crisply its flats meet each other and the ellipsoid: the higher, the sharper its edges */
  sharpness: number
}

const noise = simplex3d.create(0x6D_6F_6F_6E)
/** how many directions, spread evenly all round, a form is measured along for its size and volume */
const measured = 600
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
/** the directions a form is measured along, each standing for the same share of all the room round its middle */
const around: ReadonlyArray<Vec3> = Array.from({length: measured}, (_, i): Vec3 => {
  const y = 1 - (i + 0.5) * 2 / measured
  const level = Math.sqrt(1 - y * y)
  return [Math.cos(i * goldenAngle) * level, y, Math.sin(i * goldenAngle) * level]
})
/** straight down and up, where a form lying flat tends to reach lowest and highest */
const poles: ReadonlyArray<Vec3> = [[0, -1, 0], [0, 1, 0]]
/** how many turns of a form around its upright axis, over a quarter turn, are tried for the smallest box round it */
const turns = 45
/** A direction of unit length from two rolls, anywhere all round, or only as far down as `lowest`, the least its y may be. */
function rollDirection(random: StableRandom, lowest = -1): Vec3 {
  const y = lowest + (1 - lowest) * random.makeChild('height').roll()
  const turn = random.makeChild('turn').roll() * Math.PI * 2
  const level = Math.sqrt(1 - y * y)
  return [Math.cos(turn) * level, y, Math.sin(turn) * level]
}
/**
 * How far the surface of the build lies from its middle along the direction `(x, y, z)` of unit length, in meters.
 *
 * Each flat and the ellipsoid tell how many times as far as they allow a point lies; the powers of all of these add up, so the strictest wins and two about as strict round each other off.
 */
function reachOf({crown, dents, facets, lump, lumpiness, offset: [offsetX, offsetY, offsetZ], roughness, sharpness}: Build, x: number, y: number, z: number) {
  // two octaves of lumps, the finer half as strong
  const lumps = 1 + lumpiness * (simplex3d.sample(noise, x * 1.2 + offsetX, y * 1.2 + offsetY, z * 1.2 + offsetZ) + simplex3d.sample(noise, x * 2.4 + offsetY, y * 2.4 + offsetZ, z * 2.4 + offsetX) / 2)
  let sum = (Math.hypot(x / lump[0], y / (y > 0 ? crown : lump[1]), z / lump[2]) / lumps) ** sharpness
  let lying = 0
  for (const [index, {distance, normal}] of facets.entries()) {
    const toward = x * normal[0] + y * normal[1] + z * normal[2]
    if (toward <= 0) {
      continue
    }
    const share = (toward / distance) ** sharpness
    sum += share
    if (index === 0) {
      lying = share
    }
  }
  // How much of the surface here is anything but the flat it lies on, which stays smooth, so it lies steady.
  const loose = 1 - lying / sum
  let hollow = 0
  for (const {depth, direction, width} of dents) {
    const off = 2 * (1 - x * direction[0] - y * direction[1] - z * direction[2])
    hollow += depth * Math.exp(-off / (width * width))
  }
  const skin = roughness * simplex3d.sample(noise, x * 2.2 + offsetZ, y * 2.2 + offsetX, z * 2.2 + offsetY)
  return sum ** (-1 / sharpness) * (1 + (skin - hollow) * loose)
}
/** What the rolls of `random` shape a rock of, laid out round a block about `length` meters long. */
function rollBuild(random: StableRandom, length: number): Build {
  const halfLength = length / 2
  const halfWidth = halfLength * random.makeChild('width').vary(0.78, 0.16)
  const halfHeight = halfWidth * random.makeChild('height').vary(0.7, 0.15)
  const roundness = random.makeChild('roundness').vary(1.55, 0.25)
  // Level, so it lies flat on whatever bears it.
  const base: Facet = {
    normal: [0, -1, 0],
    distance: halfHeight * random.makeChild('base').vary(0.85, 0.1),
  }
  const lean = random.makeChild('top')
  const top: Facet = {
    normal: rollDirection(lean, Math.cos(0.6 * lean.makeChild('lean').roll())),
    distance: halfHeight * lean.makeChild('distance').vary(1, 0.15),
  }
  // Its sides stand round an ellipse as long and as wide as the block, unevenly, each leaning in or out a little.
  const sideCount = random.makeChild('sides').rollInteger(4, 6)
  const firstTurn = random.makeChild('turn').roll() * Math.PI * 2
  const sides = Array.from({length: sideCount}, (_, side): Facet => {
    const own = random.makeChild(['side', side])
    const turn = firstTurn + (side + own.makeChild('turn').vary(0, 0.3)) * Math.PI * 2 / sideCount
    const tip = own.makeChild('tip').vary(0.08, 0.33)
    return {
      normal: [Math.cos(turn) * Math.cos(tip), Math.sin(tip), Math.sin(turn) * Math.cos(tip)],
      distance: Math.hypot(halfLength * Math.cos(turn), halfWidth * Math.sin(turn)) * own.makeChild('distance').vary(0.92, 0.08),
    }
  })
  const facets = [base, top, ...sides]
  const block: Build = {
    facets,
    dents: [],
    lump: [halfLength * roundness, halfHeight * roundness, halfWidth * roundness],
    crown: halfHeight * random.makeChild('crown').vary(1.2, 0.15),
    lumpiness: random.makeChild('lumpiness').vary(0.1, 0.04),
    offset: [0, 1, 2].map(axis => random.makeChild(['offset', axis]).roll() * 64) as Vec3,
    roughness: random.makeChild('roughness').vary(0.022, 0.008),
    sharpness: random.makeChild('sharpness').vary(20, 8),
  }
  // Chips struck off wherever, each taking a slice of what was left there, but never from below, where it would tip the flat it lies on.
  const chipCount = random.makeChild('chips').rollInteger(2, 5)
  for (let chip = 0; chip < chipCount; chip++) {
    const own = random.makeChild(['chip', chip])
    const normal = rollDirection(own, -0.2)
    facets.push({
      normal,
      distance: reachOf(block, ...normal) * own.makeChild('distance').vary(0.8, 0.1),
    })
  }
  return {
    ...block,
    dents: Array.from({length: random.makeChild('dents').rollInteger(1, 3)}, (_, dent): Dent => {
      const own = random.makeChild(['dent', dent])
      return {
        direction: rollDirection(own, -0.2),
        depth: own.makeChild('depth').vary(0.07, 0.03),
        width: own.makeChild('width').vary(0.45, 0.15),
      }
    }),
  }
}
/** The smallest upright box round the points among the turns around the upright axis tried: the turn, as its cosine and sine, and, turned by it, how far the box reaches along x and z and where its middle lies. */
function smallestBox(points: ReadonlyArray<Vec3>) {
  let smallest = {
    turn: [1, 0] as readonly [cosine: number, sine: number],
    size: [Infinity, Infinity] as readonly [x: number, z: number],
    middle: [0, 0] as readonly [x: number, z: number],
  }
  for (let step = 0; step < turns; step++) {
    const angle = step * Math.PI / 2 / turns
    const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
    let [leastX, mostX, leastZ, mostZ] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const [x, , z] of points) {
      const alongX = x * cosine + z * sine
      const alongZ = z * cosine - x * sine
      leastX = Math.min(leastX, alongX)
      mostX = Math.max(mostX, alongX)
      leastZ = Math.min(leastZ, alongZ)
      mostZ = Math.max(mostZ, alongZ)
    }
    if ((mostX - leastX) * (mostZ - leastZ) < smallest.size[0] * smallest.size[1]) {
      smallest = {
        turn: [cosine, sine],
        size: [mostX - leastX, mostZ - leastZ],
        middle: [(leastX + mostX) / 2, (leastZ + mostZ) / 2],
      }
    }
  }
  return smallest
}

/**
 * The form of a loose rock, as the rolls of `random` shape it: a lump that broke off as a block and wore round since, 11 to 25 cm long, the small ones common and the large ones rare.
 *
 * It is a block between a level flat it lies on, a leaning one on top and four to six uneven sides, with a few chips struck off its corners and edges. A lumpy ellipsoid round the block rounds off whatever of it reaches further out, all of them blending into each other more or less softly, by its sharpness. A few hollows are knocked out of it and its skin is uneven, but for the flat it lies on.
 *
 * Every point of its surface can be seen from its middle, so it is measured by how far it reaches from there along a direction. In its own frame it lies on the ground at y = 0, the box round it as small as it gets and its middle over the origin.
 */
export default class RockForm {
  /** the box round it: how far it reaches along x, up and along z all told, in meters */
  readonly size: Vec3
  /** how much room it takes up, in cubic meters */
  readonly volume: number
  private readonly build: Build
  /** where its middle, which it is measured from, lies in its own frame */
  private readonly middle: Vec3
  /** how it is turned around its upright axis in its own frame, as the cosine and sine of the angle */
  private readonly turn: readonly [cosine: number, sine: number]

  constructor(random: StableRandom) {
    const length = 0.11 + 0.14 * random.makeChild('length').roll() ** 1.6
    const rolled = rollBuild(random, length)
    // Measured as it came out: how much room it takes up, and the smallest box round it.
    const surface = [...around, ...poles].map(([x, y, z]): Vec3 => {
      const reach = reachOf(rolled, x, y, z)
      return [x * reach, y * reach, z * reach]
    })
    const heights = surface.map(([, y]) => y)
    const foot = -Math.min(...heights)
    const {middle: [middleX, middleZ], size: [width, depth], turn} = smallestBox(surface)
    const height = foot + Math.max(...heights)
    // All of it grows or shrinks alike, so the box is as long as rolled.
    const scale = length / Math.max(width, height, depth)
    this.build = {
      ...rolled,
      crown: rolled.crown * scale,
      facets: rolled.facets.map(({distance, normal}) => ({
        normal,
        distance: distance * scale,
      })),
      lump: [rolled.lump[0] * scale, rolled.lump[1] * scale, rolled.lump[2] * scale],
    }
    this.turn = turn
    this.size = [width * scale, height * scale, depth * scale]
    this.middle = [-middleX * scale, foot * scale, -middleZ * scale]
    // A cone of a third of its reach cubed for each of the directions spread evenly.
    this.volume = 4 * Math.PI / 3 * surface.slice(0, measured).reduce((sum, point) => sum + Math.hypot(...point) ** 3, 0) / measured * scale ** 3
  }

  /** Where its surface lies along the direction `(x, y, z)` of unit length from its middle, before it is turned into its own frame, written to `target` in its own frame. */
  point(x: number, y: number, z: number, target: Vector3) {
    const reach = reachOf(this.build, x, y, z)
    const [middleX, middleY, middleZ] = this.middle
    const [cosine, sine] = this.turn
    return target.set(middleX + (x * cosine + z * sine) * reach, middleY + y * reach, middleZ + (z * cosine - x * sine) * reach)
  }
}
