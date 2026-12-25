import type {Vector3} from 'three/webgpu'

import {DEGREES_TO_RADIANS as degrees} from 'math'

import {samples, v} from '../lib/sections.ts'
import {at, girth} from './Tower.ts'

const {abs, acos, atan2, cos, hypot, max, min, PI, sign, sin, sqrt} = Math

/** A place an arm passes, which may depend on how thick it is there. `grip` is where its suckers face. Without one, the arm twists no more than it has to on its way to the next. */
export type Anchor = {
  grip?: Vector3
  place: (thickness: number) => Vector3
}
/** The rolled-up tip of an arm, drawn onto a plane or onto the wall of the tower. */
export type Scroll = {
  /** by how many degrees it turns, negative if clockwise */
  by: number
  radius: number
  /** what is left of the radius after a full turn */
  shrink?: number
  /** the place on that surface and where the suckers face there */
  spot: (x: number, y: number) => Anchor
  /** the way back, for a place in space */
  unroll: (place: Vector3) => readonly [x: number, y: number]
}
type Point = readonly [x: number, y: number, z: number]
/** through the air or along the reef */
export const reach = (place: Point, grip?: Point): Anchor => ({
  grip: grip && v(...grip),
  place: () => v(...place),
})
/** Lies on the wall of the tower, into which it presses a bit. `roll` turns its suckers up from the wall, in degrees. */
export const cling = (turn: number, height: number, roll?: number): Anchor => {
  const wall = at(height, girth(height), turn)
  const inward = at(height, 0, turn).sub(wall).normalize()
  const upward = at(height + 1, 0, turn).sub(at(height, 0, turn)).normalize()
  return {
    grip: roll === undefined ? undefined : inward.clone().multiplyScalar(cos(roll * degrees)).addScaledVector(upward, sin(roll * degrees)),
    place: thickness => wall.clone().addScaledVector(inward, -0.97 * thickness),
  }
}
type Turns = Pick<Scroll, 'by' | 'radius' | 'shrink'>
/** A scroll in the air, whose flat side with the suckers shows toward `face`. */
export const scroll = (center: Point, face: Point, turns: Turns): Scroll => {
  const middle = v(...center)
  const normal = v(...face).normalize()
  const right = v(normal.z, 0, -normal.x).normalize()
  const upward = normal.clone().cross(right)
  return {
    ...turns,
    spot: (x, y) => {
      const away = right.clone().multiplyScalar(x).addScaledVector(upward, y)
      return {
        grip: normal.clone().addScaledVector(away, 0.5 / away.length()),
        place: () => middle.clone().add(away),
      }
    },
    unroll: place => {
      const offset = place.clone().sub(middle)
      return [offset.dot(right), offset.dot(upward)]
    },
  }
}
/** the same on the wall of the tower */
export const scrollOn = (turn: number, height: number, turns: Turns): Scroll => {
  const wide = girth(height) * degrees
  const base = at(height, 0, 0)
  const upward = at(height + 1, 0, 0).sub(base)
  return {
    ...turns,
    spot: (x, y) => cling(turn + x / wide, height + y, 180),
    unroll: place => {
      const offset = place.clone().sub(base)
      const ahead = at(height, 1, turn).sub(base)
      const aside = at(height, 1, turn + 90).sub(base)
      return [atan2(offset.dot(aside), offset.dot(ahead)) * girth(height), offset.dot(upward)]
    },
  }
}
/** The places on a scroll, in which an arm arrives from another place without a kink. */
export const unfurl = ({by, radius, shrink = 0.34, spot, unroll}: Scroll, from: Vector3) => {
  const [x, y] = unroll(from)
  const start = atan2(y, x) + sign(by) * acos(min(1, radius / hypot(x, y)))
  const count = Math.round(abs(by) / 45)
  const spots = samples(count + 1, i => {
    const turn = by * i / count * degrees
    const reached = radius * shrink ** (abs(turn) / 2 / PI)
    return spot(reached * cos(start + turn), reached * sin(start + turn))
  })
  // Two places close together would put a kink between them.
  return sqrt(max(0, x ** 2 + y ** 2 - radius ** 2)) < radius / 3 ? spots.slice(1) : spots
}
