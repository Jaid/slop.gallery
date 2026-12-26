import type {Bead} from './Arm.ts'

import {DEGREES_TO_RADIANS as degrees} from 'math'

import Cage from '../lib/Cage.ts'
import CarvedSegment from '../lib/CarvedSegment.ts'
import {middle, v} from '../lib/sections.ts'
import Solid from '../lib/Solid.ts'
import Arm from './Arm.ts'
import {arms as shapes} from './arms.ts'
import Head, {headBeads} from './Head.ts'
import {wallAt} from './Tower.ts'

const {abs, cos, sin} = Math
const mouth = [0.03, 1.12, 0.62] as const
// The crown around it leans against the tower.
const upward = v(0, 0.82, 0.57).normalize()
const forward = v(0, -0.57, 0.82).normalize()
/** A place around the mouth, which has less room toward the tower. */
const beside = (turn: number, radius: number, height: number) => {
  const ahead = cos(turn * degrees)
  return v(...mouth).addScaledVector(v(1, 0, 0), radius * sin(turn * degrees)).addScaledVector(forward, radius * ahead * (ahead < 0 ? 0.72 : 1)).addScaledVector(upward, height)
}
/** Grows eight arms out of the ring of corners the head ends in, two of which belong to each. Neighbors share an edge, from which their skin spans a web. */
const crown = (cage: Cage, collar: ReadonlyArray<number>) => {
  const table = shapes()
  const {length} = table
  const turnOf = (k: number) => table[(k + length) % length].turn + 360 * Math.floor(k / length)
  // Each one starts halfway to its neighbors.
  const borders = table.map((_, k) => (turnOf(k - 1) + turnOf(k)) / 2)
  const webs = borders.map(turn => ({
    above: cage.vertex(beside(turn, 0.7, 0.1)),
    below: cage.vertex(beside(turn, 0.58, -0.08)),
  }))
  const center = cage.vertex(beside(0, 0, -0.12))
  return table.map((shape, k) => {
    const web = webs[k]
    const nextWeb = webs[(k + 1) % length]
    const breadth = (turnOf(k + 1) - turnOf(k - 1)) / 2
    const left = cage.vertex(beside(borders[k] + 0.25 * breadth, 0.6, 0.19))
    const back = cage.vertex(beside(borders[k] + 0.5 * breadth, 0.58, 0.24))
    const right = cage.vertex(beside(borders[k] + 0.75 * breadth, 0.6, 0.19))
    const belly = cage.vertex(beside(shape.turn, 0.5, -0.2))
    const [a, b, c] = [2 * k - 1, 2 * k, 2 * k + 1].map(i => collar.at(i % collar.length)!)
    // Four edges of the arm meet two of the head.
    for (const face of [[web.above, left, b, a], [left, back, right, b], [right, nextWeb.above, c, b], [nextWeb.below, belly, web.below, center]]) {
      cage.face(face, `crown:${shape.name}`)
    }
    const opening = [web.above, left, back, right, nextWeb.above, nextWeb.below, belly, web.below]
    const arm = new Arm(middle(opening.map(corner => cage.at(corner))), v(0, 0, 0).sub(upward), shape)
    arm.grow(cage, opening)
    return arm
  })
}

/** Its head runs out into eight arms in a single skin. */
export default class Kraken extends CarvedSegment {
  /** the balls that stand for all of it that may lie on the reef, once it is carved */
  readonly beads: Array<Bead> = []

  override apply() {
    const cage = new Cage
    const head = new Head(this.mesh, cage)
    head.apply()
    const arms = crown(cage, head.rings[0])
    const suckers = this.plantSuckers(arms, this.carve(cage))
    this.beads.push(...arms.flatMap(arm => arm.beads()), ...suckers)
  }

  /** Rounds off its skin. */
  carve(cage: Cage) {
    return cage.carve(this.mesh.carving)
  }

  /** Lets a sucker grow wherever nothing is in its way: neither the tower, the head or another arm, nor another sucker, as on the inside of a bend. */
  plantSuckers(arms: ReadonlyArray<Arm>, {hulls, skin}: ReturnType<Cage['carve']>) {
    const {carving} = this.mesh
    const surface = new Solid(skin)
    const suckers: Array<Bead> = []
    const strings = arms.map(arm => arm.beads())
    const skull = headBeads()
    for (const [k, arm] of arms.entries()) {
      arm.suckers(carving, surface, hulls, (sucker, way) => {
        const clears = ({radius, spot}: Bead) => sucker.spot.distanceTo(spot) > sucker.radius + radius
        const isFree = wallAt(sucker.spot) > sucker.radius
          && suckers.every(clears)
          && skull.every(clears)
          // On its own arm, only what comes back to it can be in the way.
          && strings.every((beads, j) => beads.every(bead => j === k && abs(bead.way - way) < 2.4 * (bead.radius + sucker.radius) || clears(bead)))
        if (isFree) {
          suckers.push(sucker)
        }
        return isFree
      })
    }
    return suckers
  }
}
