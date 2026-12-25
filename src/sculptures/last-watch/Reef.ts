import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Section} from '../lib/sections.ts'
import type Kraken from './Kraken.ts'
import type {Vector3} from 'three/webgpu'

import {DEGREES_TO_RADIANS as degrees, smoothstep, wrap} from 'math'

import randomOf from '#src/lib/randomOf.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, middle, v} from '../lib/sections.ts'
import {door} from './Openings.ts'
import {girth} from './Tower.ts'

const {abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt} = Math

type Ball = {
  radius: number
  spot: Vector3
}

/** Moves the sides of a convex outline toward its middle, all by the same distance. */
const shrink = (corners: Section, center: Vector3, distance: number): Section => {
  const inward = (a: Vector3, b: Vector3) => {
    const across = v(a.z - b.z, 0, b.x - a.x).normalize()
    return across.dot(center.clone().sub(a)) < 0 ? across.negate() : across
  }
  return corners.map((corner, i) => {
    const before = inward(corners.at(i - 1)!, corner)
    const after = inward(corner, corners[(i + 1) % corners.length])
    return corner.clone().addScaledVector(before.clone().add(after), distance / (1 + before.dot(after)))
  })
}
/** how a column is worn along the edge of its top: from the side inward and down from the top */
const arris = [[0, 0.021], [0.005, 0.007], [0.018, 0]]
/** how far above the socket the columns end, and their colliders. Only the sole has to stand on it. Any closer, the physics would test every single column against the socket in every step, which takes twice as long. */
const lift = {
  collider: 0.05,
  stone: 0.004,
}
/** the middle of the steps, which wind around the tower */
const axis = [-0.19, -0.34] as const
/** One flight from the door down to the reef: a landing of three columns, on which both jambs of the door stand, and a column for every step, in degrees around the tower. */
const flight = {
  drop: 0.084,
  from: door.turn + 21,
  landing: 1.035,
  steps: 8,
  tread: 9,
}
const landingFrom = door.turn - 21
const outside = (turn: number) => 0.86 + 0.14 * smoothstep(door.turn, 280, turn)
const beside = (turn: number, radius: number) => v(axis[0] + radius * sin(turn * degrees), 0, axis[1] + radius * cos(turn * degrees))
/** How high the steps are in a direction from the tower and how far out they reach there, 0 beside them. `margin` is how much farther around counts, in radians. */
const stepAt = (turn: number, margin: number) => {
  const {drop, from, landing, steps, tread} = flight
  const wide = margin / degrees
  const isBeside = turn < landingFrom - wide || turn > from + steps * tread + wide
  return {
    edge: isBeside ? 0 : outside(turn),
    height: landing - drop * max(0, min(steps, floor((turn + wide - from) / tread) + 1)),
  }
}
/** between the middles of two neighboring columns */
const pitch = 0.315
/** the middle of a column in a slightly uneven honeycomb */
const cell = (i: number, j: number) => {
  const roll = (salt: number) => randomOf(i * 31 + j * 57 + 500, salt) - 0.5
  return v(pitch * (i + j / 2) + 0.07 * roll(1), 0, pitch * sqrt(3) / 2 * j - 0.08 + 0.07 * roll(2))
}
const neighbors = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
/** how far the reef reaches in a direction, up to the middle of its outermost columns */
const coast = (turn: number) => 1.19 + 0.05 * sin(3 * turn + 1) + 0.03 * sin(5 * turn)
/** How high a column can be until it meets one of these balls. */
const headroom = (center: Vector3, breadth: number, weight: ReadonlyArray<Ball>) => min(...weight.map(({radius, spot}) => {
  const apart = max(0, hypot(spot.x - center.x, spot.z - center.z) - breadth * 0.96)
  // Whatever lies on it presses into it a bit.
  return apart < radius ? spot.y - sqrt(radius ** 2 - apart ** 2) + 0.008 : Infinity
}))

/** A reef of basalt columns, from some of which the steps to the door are hewn. */
export default class Reef extends CarvedSegment<CarvedMesh & {readonly kraken: Kraken}> {
  override apply() {
    this.sole()
    this.causeway()
    this.stairs()
  }

  /** Basalt like that of the Giant’s Causeway. Three columns meet in every corner, so they stand wall to wall. Whatever lies on them has broken them off just beneath it. */
  causeway() {
    const {beads} = this.mesh.kraken
    for (let i = -7; i <= 7; i++) {
      for (let j = -5; j <= 5; j++) {
        const center = cell(i, j)
        const out = hypot(center.x, center.z + 0.08)
        if (out > coast(atan2(center.x, center.z + 0.08))) {
          continue
        }
        const corners = neighbors.map(([di, dj], k) => {
          const [ei, ej] = neighbors[(k + 1) % 6]
          return middle([center, cell(i + di, j + dj), cell(i + ei, j + ej)])
        })
        const breadth = max(...corners.map(corner => corner.distanceTo(center)))
        const away = hypot(center.x - axis[0], center.z - axis[1])
        const turn = wrap(atan2(center.x - axis[0], center.z - axis[1]) / degrees, 0, 360)
        if (away + breadth < max(girth(0.6), stepAt(turn, -breadth / away).edge)) {
          continue // nothing of it would show
        }
        const steps = stepAt(turn, breadth / away)
        const chance = randomOf(i * 13 + j * 71 + 900, 3)
        // The tower stands on level ones.
        const isBase = away - breadth < girth(0.55)
        let height = isBase ? 0.56 + 0.07 * chance : 0.09 + 0.52 * (1 - smoothstep(0.6, 1.15, out)) + 0.2 * chance * (1.5 - out)
        if (steps.edge) {
          // They climb along the steps, whose edge they leave free.
          height = steps.height - (away - breadth < steps.edge ? 0.05 + 0.05 * chance : 0.12 + 0.3 * chance)
        }
        const slope = isBase || steps.edge ? 0 : 0.09 * abs(sin(7 * chance))
        this.column(corners, max(0.07, min(height, headroom(center, breadth, beads)) - slope * breadth), v(sin(chance * 2 * PI), 0, cos(chance * 2 * PI)).multiplyScalar(slope))
      }
    }
  }

  /** A column of basalt with this outline, which keeps a joint to its neighbors. `tilt` is the slope of its top. */
  column(corners: Section, height: number, tilt: Vector3 = v(0, 0, 0)) {
    const {carving} = this.mesh
    const center = middle(corners)
    const ring = (inset: number) => shrink(corners, center, 0.0025 + inset)
    const level = (y: number) => ({x, z}: Vector3) => v(x, y, z)
    const top = (drop: number) => (corner: Vector3) => v(corner.x, height - drop + tilt.dot(corner.clone().sub(center)), corner.z)
    const outline = ring(0)
    const head = (detail: number) => curve(arris, detail).map(([inset, drop]) => ring(inset).map(top(drop)))
    carving.weave([
      [level(lift.stone)(center)],
      outline.map(level(lift.stone)),
      ...head(carving.detail),
      [top(0)(center)],
    ], {crease: 25})
    const area = outline.reduce((sum, corner, i) => sum + corner.clone().sub(center).cross(outline[(i + 1) % outline.length].clone().sub(center)).length() / 2, 0)
    carving.collider([...outline.map(level(lift.collider)), ...head(1).flat()], area * height)
  }

  /** what the reef rests on, out of sight beneath its columns */
  sole() {
    const {carving} = this.mesh
    carving.foot(detail => [[0, 0], [0.94, 0], [0.94, 0.045], [0, 0.045]].map(([radius, height]) => circle(radius ? 32 * detail : 1, turn => v(radius * sin(turn), height, radius * cos(turn) - 0.08))), [3])
  }

  stairs() {
    const {drop, from, landing, steps, tread} = flight
    const step = (start: number, end: number, height: number) => {
      const half = (start + end) / 2
      this.column([beside(start, 0.4), beside(start, outside(start)), beside(half, outside(half) + 0.04), beside(end, outside(end)), beside(end, 0.4)], height)
    }
    const wide = (from - landingFrom) / 3
    for (let i = 0; i < 3; i++) {
      step(landingFrom + i * wide, landingFrom + (i + 1) * wide, landing)
    }
    for (let i = 0; i < steps; i++) {
      step(from + i * tread, from + (i + 1) * tread, landing - drop * (i + 1))
    }
  }
}
