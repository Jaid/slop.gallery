import type {Section} from '../lib/sections.ts'
import type {Vector3} from 'three/webgpu'

import {DEGREES_TO_RADIANS as degrees} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {between, circle, samples, v} from '../lib/sections.ts'

const {cos, exp, floor, max, min, sin, sqrt} = Math
/** how far the tower leans to the left */
const list = 5.8 * degrees

/** A place on the tower. It has a slight list, and whatever stands on it tips along. `turn` counts in degrees from the front to the right, `across` leads sideways from there. */
export const at = (height: number, radius: number, turn: number, across = 0) => {
  const x = radius * sin(turn * degrees) + across * cos(turn * degrees)
  return v(-0.09 + x * cos(list) - height * sin(list), height * cos(list) + x * sin(list), -0.34 + radius * cos(turn * degrees) - across * sin(turn * degrees))
}
/** how thick the tower is, which spreads toward its foot like the trunk of an oak */
export const girth = (height: number) => 0.335 + 0.36 * exp((0.55 - height) / 1.35)

const foot = 0.27
const top = 3.24
/** how far a place is from the wall of the tower, negative within */
export const wallAt = (place: Vector3) => {
  const offset = place.clone().sub(at(0, 0, 0))
  const upward = at(1, 0, 0).sub(at(0, 0, 0))
  const height = offset.dot(upward)
  return height > top ? Infinity : offset.addScaledVector(upward, -height).length() - girth(height)
}
const courses = 11
const rise = (top - foot) / courses
const blocks = 9
/** half as wide as a joint, and how deep it is */
const joint = {
  depth: 0.013,
  width: 0.011,
}
/** the way across a block, from the joint before it to the one after: half a joint, the face with one bend in its middle, half a joint */
const steps = 4
/** how much is missing from the face of a block at a distance from its edge, whose arris is round */
const worn = (distance: number) => joint.depth * (1 - sqrt(1 - (1 - min(1, distance / joint.width)) ** 2))
/** The wall, all courses of ashlar in a single skin. Every other course is laid half a block farther. */
export default class Tower extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const cuts = samples(courses - 1, i => i + 1).filter(i => i % 2 === 1)
    carving.loft(detail => {
      const heights = samples(courses * 3 * detail, i => {
        const step = i / detail
        const course = floor(step / 3)
        return {
          course,
          up: between([0, joint.width, rise - joint.width, rise], step - course * 3),
        }
      })
      const rows = heights.map(({course, up}): Section => {
        const height = foot + course * rise + up
        const radius = girth(height)
        const edge = min(up, rise - up)
        const block = 360 / blocks
        const half = joint.width / radius / degrees
        return circle(blocks * steps * detail, (_, i) => {
          // In the joints between two courses, the stations come together halfway.
          const shift = course % 2 * steps / 2
          const place = i / detail - shift
          const number = floor(place / steps)
          const across = between([0, half, block / 2, block - half, block], place - number * steps)
          const turn = number * block + across + shift * block / steps
          const even = i / detail * block / steps
          const lies = min(1, edge / joint.width)
          const beside = min(across, block - across) * degrees * radius
          return at(height, radius - max(worn(edge), worn(beside)), even + (turn - even) * lies)
        })
      })
      return [[at(foot, 0, 0)], ...rows, circle(blocks * steps * detail, (_, i) => at(top, girth(top), i * 360 / blocks / steps / detail)), [at(top, 0, 0)]]
    }, cuts.map(i => i * 3 + 1), false, 38)
  }
}
