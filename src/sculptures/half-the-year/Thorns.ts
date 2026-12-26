import type {Point} from './Portrait.ts'

import {smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import {bell} from './Portrait.ts'

const {cos, PI, sin} = Math
// Two briars spring from opposite shoulders. One describes a broken oval against the light, the other dives through it and rests on it where they cross.
const halo: Array<Point> = [
  [-0.82, 1.53, -0.27],
  [-1.189, 2.118, -0.457],
  [-1.384, 2.629, -0.39],
  [-1.468, 3.147, -0.143],
  [-1.387, 3.72, 0.138],
  [-1.107, 4.253, 0.395],
  [-0.72, 4.634, 0.482],
  [-0.137, 4.904, 0.419],
  [0.414, 4.937, 0.245],
  [0.961, 4.721, 0.018],
  [1.341, 4.261, -0.244],
  [1.455, 3.703, -0.433],
  [1.401, 3.185, -0.514],
  [1.208, 2.809, -0.455],
  [0.949, 2.623, -0.37],
]
const briar: Array<Point> = [
  [0.881, 1.167, 0.258],
  [1.251, 1.806, 0.495],
  [1.421, 2.36, 0.399],
  [1.421, 2.881, 0.058],
  [1.336, 3.341, -0.467],
  [1.209, 3.79, -0.779],
  [0.957, 4.297, -0.833],
  [0.53, 4.695, -0.676],
  [0.021, 4.829, -0.399],
  [-0.544, 4.769, 0.079],
  [-1.068, 4.477, 0.49],
  [-1.253, 4.019, 0.715],
  [-1.257, 3.553, 0.763],
  [-1.04, 3.214, 0.604],
  [-0.763, 3.156, 0.307],
]

export default class Thorns extends CarvedSegment {
  override apply() {
    this.arc(halo, 0.07, 60, 23, 8, 1)
    this.arc(briar, 0.051, 53, 15, 7, -1)
  }

  arc(nodes: Array<Point>, thickness: number, steps: number, count: number, sides: number, forward: -1 | 1) {
    const {carving} = this.mesh
    const spine = Path.through(nodes.map(p => v(...p)), [v(0, 0, 1), v(0, 0, 1)])
    const thick = (t: number) => thickness * (1.147 - 0.385 * t + 0.052 * sin(t * 27)) * (1 - smoothstep(0.878, 1, t))
    const hooks = samples(count, i => {
      const t = (i + 1.245 + 0.17 * sin(i * 7.93)) / (count + 1.997)
      const {normal, point, side, tangent} = spine.at(t)
      const out = side.multiplyScalar(forward)
      const a = i % 2 === 0 ? 0.43 * cos(i * 2.17) : (i % 4 === 1 ? 1.36 : -1.72) + 0.43 * sin(7.23 * i)
      const reach = 2.5 + 0.81 * cos(4 * i) + 0.88 * bell(t - 0.53, 0.163)
      const direction = out.multiplyScalar(cos(a)).addScaledVector(normal, sin(a))
      const r = thick(t)
      // Each prickle first rises at right angles to the stem, then leans back toward its root.
      const barb = direction.clone().multiplyScalar(reach * r).addScaledVector(tangent, -1.42 * r)
      const end = point.clone().add(barb)
      // Near the sides of the block, turn the very tips forward or back rather than breaking their points off.
      for (const axis of ['x', 'y'] as const) {
        const limit = axis === 'y' ? 5.178 : 1.571
        if (Math.abs(end[axis]) <= limit) {
          continue
        }
        const turn = Math.abs(end[axis]) - limit
        barb[axis] -= Math.sign(end[axis]) * turn
        barb.z += (barb.z > 0 ? 1 : -1) * turn * 1.56
      }
      return {
        barb,
        direction,
        point,
        r,
        t,
        tangent,
      }
    })
    carving.loft(detail => samples(steps * detail + 1, i => {
      const t = i / (steps * detail)
      const {normal, point, side} = spine.at(t)
      if (i === 0 || i === steps * detail) {
        return [point]
      }
      let bud = 0
      for (const hook of hooks) {
        bud += bell(t - hook.t, 0.011)
      }
      return circle(sides * detail, a => {
        const r = thick(t) * (1 + 0.187 * bud + 0.092 * cos(3 * a + t * 38))
        return point.clone().addScaledVector(side, r * cos(a)).addScaledVector(normal, r * sin(a))
      })
    }), samples(17, i => Math.round((i + 1) * steps / 18)), false, 83)
    for (const {barb, direction, point, r, tangent} of hooks) {
      const across = direction.clone().cross(tangent)
      const shape = [[0.016, 0], [0.181, 0.978], [0.46, 0.55], [1, 0]]
      carving.loft(detail => curve(shape, detail).map(([t, span]) => {
        const center = point.clone().addScaledVector(barb, t).addScaledVector(tangent, r * 0.437 * sin(t * PI))
        return circle(span ? 6 * detail : 1, a => {
          const along = r * span * cos(a)
          return center.clone().addScaledVector(tangent, 1.19 * along).addScaledVector(direction, 0.451 * t * along).addScaledVector(across, 0.811 * r * span * sin(a))
        })
      }))
    }
  }
}
