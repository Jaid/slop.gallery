import type {Relief} from '../../lib/Cage.ts'
import type {Joint} from '../digits.ts'
import type {Vector3} from 'three/webgpu'

import {smoothstep} from 'math'

import {bell} from '../places.ts'

const {abs, hypot, max, min} = Math
/** A nail, all of it in shares of half the thickness of its finger: from where to where it goes, measured from the last joint, and half its breadth. */
const nail = {
  from: -1.95,
  half: 0.74,
  to: -0.12,
} as const
/** how far the two creases over a joint are from its middle, in the same shares */
const fold = 0.2
/** where a place is beside a joint, in shares of half the thickness of the finger */
const local = (place: Vector3, {along, back, beside, half, point}: Joint) => {
  const offset = place.clone().sub(point).divideScalar(half)
  return [offset.dot(along), offset.dot(beside), offset.dot(back)] as const
}
/** how far a place is out of the rounded outline of a nail, negative on it */
const outline = (x: number, y: number) => {
  const middle = (nail.from + nail.to) / 2
  const round = 0.45
  const [dx, dy] = [abs(x - middle) - (nail.to - nail.from) / 2 + round, abs(y) - nail.half + round]
  return hypot(max(0, dx), max(0, dy)) + min(0, max(dx, dy)) - round
}

/** The nails of fingers or toes, each in its bed, and the creases over their joints. */
export default class Nails implements Relief {
  constructor(private readonly digits: ReadonlyArray<ReadonlyArray<Joint>>) {}

  at(place: Vector3) {
    let height = 0
    for (const digit of this.digits) {
      for (const [i, joint] of digit.entries()) {
        const [x, y, z] = local(place, joint)
        if (abs(x) > 3 || abs(y) > 1.3 || z < 0 || z > 2) {
          continue
        }
        if (i === digit.length - 1) {
          const beyond = outline(x, y)
          // The plate stands out a little and lies in a groove, which runs out toward the fingertip.
          height += joint.half * (0.045 * smoothstep(0.02, -0.06, beyond) - 0.1 * bell(beyond - 0.03, 0.07) * smoothstep(-0.3, -0.8, x))
        } else if (i > 0 || digit.length < 3) {
          height -= joint.half * 0.036 * (bell(x - fold, 0.09) + bell(x + fold, 0.09)) * smoothstep(0.95, 0.4, abs(y))
        }
      }
    }
    return height
  }

  grain(place: Vector3) {
    let size = Infinity
    for (const joint of this.digits.flat()) {
      const [x, y, z] = local(place, joint)
      if (z < 0 || z > 2 || abs(y) > 1.5) {
        continue
      }
      const isLast = this.digits.some(digit => digit.at(-1) === joint)
      size = min(size, joint.half * max(0.045, 0.4 * abs(isLast ? outline(x, y) : abs(x) - fold)))
    }
    return size
  }
}
