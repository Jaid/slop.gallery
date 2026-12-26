import type CarvedMesh from '../../lib/CarvedMesh.ts'
import type Solid from '../../lib/Solid.ts'
import type {Bead} from '../Arm.ts'
import type Scars from './Scars.ts'

import {DEGREES_TO_RADIANS as degrees, lerp} from 'math'

import randomOf from '#src/lib/randomOf.ts'

import CarvedSegment from '../../lib/CarvedSegment.ts'
import {circle, curve} from '../../lib/sections.ts'
import {makePath} from '../Head.ts'

const {cos, sin} = Math

/** a place on the head: the share of its spine and how far around it from the front to the right, in degrees */
type Place = readonly [share: number, turn: number]
/** A swarm of warts, which get smaller on the way. */
type Swarm = {
  count: number
  from: Place
  /** half as long as the largest warts at its start and at its end */
  sizes: readonly [first: number, last: number]
  /** how far they stray to both sides, in degrees, and a tenth as far in percent of the spine */
  stray: number
  to: Place
}
const swarm = (from: Place, to: Place, count: number, stray: number, sizes: Swarm['sizes']): Swarm => ({
  count,
  from,
  sizes,
  stray,
  to,
})
/** They follow the shape of the head from its crown down to its neck. */
const swarms: ReadonlyArray<Swarm> = [
  swarm([0.74, -46], [0.54, -37], 17, 10, [0.052, 0.028]),
  swarm([0.84, -20], [0.79, 24], 11, 10, [0.047, 0.036]),
  swarm([0.72, -8], [0.6, 4], 3, 8, [0.026, 0.022]),
  swarm([0.46, -9], [0.35, -12], 5, 4, [0.034, 0.016]),
  swarm([0.77, 45], [0.62, 48], 7, 6, [0.044, 0.022]),
  swarm([0.84, 74], [0.6, 86], 11, 11, [0.05, 0.025]),
  swarm([0.84, 148], [0.64, 160], 8, 12, [0.047, 0.025]),
  swarm([0.82, -88], [0.55, -78], 14, 12, [0.052, 0.025]),
  swarm([0.8, -142], [0.62, -148], 7, 11, [0.045, 0.025]),
]
/** a wart from its root within the skin to its top, in shares of its size: height and radius */
const pebble = [[-0.4, 0], [-0.4, 0.97], [0, 1], [0.52, 0.84], [0.86, 0.48], [1, 0]]

/** Warts like pebbles, stretched the way their swarm runs over the head. */
export default class Warts extends CarvedSegment {
  private readonly grown: Array<Bead> = []
  private readonly path = makePath()

  constructor(mesh: CarvedMesh, private readonly skin: Solid, private readonly scars: Scars) {
    super(mesh)
  }

  override apply() {
    for (const [row, {count, from, sizes, stray, to}] of swarms.entries()) {
      for (let i = 0; i < count; i++) {
        const roll = (salt: number) => randomOf(row * 31 + i, salt)
        const way = (i + roll(1)) / count
        const place: Place = [lerp(from[0], to[0], way) + 0.001 * stray * (2 * roll(5) - 1), lerp(from[1], to[1], way) + stray * (2 * roll(2) - 1)]
        const size = lerp(sizes[0], sizes[1], way) * lerp(0.45, 1, roll(3))
        this.wart(place, [to[0] - from[0], to[1] - from[1]], size, size * lerp(0.58, 0.76, roll(4)))
      }
    }
  }

  /** the place on the skin */
  on(share: number, turn: number) {
    const {normal, point, side} = this.path.at(share)
    return this.skin.reach(point, normal.multiplyScalar(cos(turn * degrees)).addScaledVector(side, -sin(turn * degrees)))!
  }

  /** Lets one grow if there is room for it: half as long as `long` in the direction of `course` and half as wide as `wide`. */
  wart([share, turn]: Place, course: Place, long: number, wide: number) {
    const {carving} = this.mesh
    const spot = this.on(share, turn)
    const isFree = this.scars.distance(spot) > long && this.grown.every(other => other.spot.distanceTo(spot) > 1.1 * (other.radius + long))
    if (!isFree) {
      return
    }
    this.grown.push({
      radius: long,
      spot,
    })
    const upward = this.on(share + 0.01, turn).sub(this.on(share - 0.01, turn))
    const aside = this.on(share, turn + 2).sub(this.on(share, turn - 2))
    const out = aside.clone().cross(upward).normalize()
    const along = upward.multiplyScalar(course[0] / 0.02).addScaledVector(aside, course[1] / 4).normalize()
    const across = out.clone().cross(along)
    carving.weave(curve(pebble, carving.detail).map(([height, radius]) => circle(radius ? 8 * carving.detail : 1, around => {
      return spot.clone().addScaledVector(out, 0.55 * wide * height).addScaledVector(along, long * radius * cos(around)).addScaledVector(across, wide * radius * sin(around))
    })))
  }
}
