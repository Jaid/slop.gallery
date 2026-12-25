import type {Vector3} from 'three/webgpu'

import {CatmullRomCurve3} from 'three/webgpu'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, cubic, curve, samples, v} from '../lib/sections.ts'
import {heart} from './Lotus.ts'

const {PI, sin, cos} = Math
export default class Pool extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    // Ripples around the wrist.
    const waves = [[0, 0], [0, 1.108], [0.026, 1.164], [0.067, 1.184], [0.122, 1.154], [0.162, 1.089], [0.171, 1.031], [0.144, 0.956], [0.149, 0.917], [0.217, 0.845], [0.226, 0.812], [0.192, 0.739], [0.211, 0.648], [0.269, 0.611], [0.274, 0.515], [0.27, 0]]
    carving.foot(detail => curve(waves, detail).map(([h, r]) => circle(r ? 72 * detail : 1, a => {
      const wave = r * (1 + 0.058 * sin(3 * a + r) + 0.023 * cos(5 * a - 2 * r))
      return v(wave * sin(a), h * (1 + r * cos(4 * a + 8 * r) * 0.112), wave * cos(a) * 0.911)
    })), [6])
    this.stem([v(-0.334, 0.114, -0.472), v(-1.005, 0.574, -0.427), v(-1.221, 1.151, 0.14), v(-0.826, 1.593, 0.608), v(0.028, 1.868, 0.807), v(0.27, 2.322, 0.729), v(-0.183, 2.91, 0.503), v(-0.257, 3.557, 0.004), heart], 0.103)
    this.stem([v(0.24, 0.078, -0.331), v(0.525, 0.628, -0.976), v(0.469, 1.18, -1.183), v(0.707, 1.817, -1.11), v(0.965, 2.177, -0.976)], 0.072)
    const bud = [[-0.179, 0], [-0.104, 0.149], [0.017, 0.262], [0.165, 0.316], [0.337, 0.291], [0.515, 0.205], [0.722, 0.102], [0.809, 0.062], [0.928, 0]]
    carving.loft(detail => curve(bud, detail).map(([h, w]) => circle(w ? 36 * detail : 1, a => {
      const r = w * (1 - 0.236 * (0.5 + 0.5 * cos(6 * a)) ** 3)
      return v(r * sin(a + h), h, r * cos(a + h)).applyAxisAngle(v(0, 0, 1), -0.471).add(v(0.898, 2.104, -1.011))
    })))
    this.leaf(v(-0.368, 0.133, 0.297), v(0.509, 0.497, 1.283), v(1.33, 0.582, 0.43), v(1.215, 1.787, 0.252), -0.816, 1.998, 0.368)
    this.leaf(v(0.399, 0.085, 0.076), v(1.057, 0.752, 0.529), v(0.79, 1.291, -0.779), v(1.534, 1.917, -0.305), 1.249, -2.29, 0.335)
    this.leaf(v(-0.504, 0.091, -0.173), v(-0.249, 0.545, -1.319), v(-1.313, 1.14, -0.275), v(-1.087, 2.332, -0.772), -0.668, 2.027, 0.348)
    this.leaf(v(-0.122, 0.086, 0.344), v(-0.659, 0.844, 1.202), v(-0.493, 1.63, 0.543), v(-1.422, 1.902, 0.427), -0.947, 1.923, 0.261)
    this.leaf(v(0.535, 0.087, -0.241), v(1.623, 0.87, -0.72), v(0.464, 0.993, -1.341), v(-0.447, 1.69, -1.257), 0.467, -2.519, 0.276)
  }

  /** Twist a pleated lance around its midrib. The two margins undulate out of phase. */
  leaf(a: Vector3, b: Vector3, c: Vector3, d: Vector3, roll: number, twist: number, width: number) {
    const {carving} = this.mesh
    const spine = (t: number) => cubic(a, b, c, d, t)
    const first = spine(0.001).sub(a).normalize()
    const build = (detail: number) => {
      const tangent = first.clone()
      const normal = v(0, 0, 1).cross(first).normalize().applyAxisAngle(first, roll)
      return samples(24 * detail + 1, i => {
        const t = i / (24 * detail)
        const p = spine(t)
        if (t === 0 || t === 1) {
          return [p]
        }
        const next = spine(t + 0.001).sub(spine(t - 0.001)).normalize()
        const axis = tangent.clone().cross(next)
        normal.applyAxisAngle(axis.clone().normalize(), Math.atan2(axis.length(), tangent.dot(next)))
        tangent.copy(next)
        const across = normal.clone().applyAxisAngle(tangent, t * twist)
        const face = across.clone().cross(tangent)
        const span = sin(PI * t ** 1.06) ** 0.76
        return circle(24 * detail, u => {
          const x = sin(u)
          const wave = 0.108 * sin(11 * t + x * 2.4 + roll)
          const crease = 0.12 * cos(6 * u) + 0.395 * x * x + wave * x ** 4
          const rib = 0.072 * (0.53 + 0.47 * span) * cos(u) * (1 + 0.41 * cos(u) ** 20)
          return p.clone().addScaledVector(across, x * width * span * (1 + wave * 0.53)).addScaledVector(face, rib + width * span * crease)
        })
      })
    }
    // Split each bent span along its midrib to leave the hollow above it open.
    const start = carving.hulls.length
    carving.loft(build, [4, 8, 12, 16, 20])
    const rows = build(1)
    for (const [j, span] of carving.hulls.splice(start).entries()) {
      const strip = rows.slice(j * 4, j * 4 + 5)
      for (const edge of [0, 12]) {
        const half = strip.flatMap(row => (row.length === 1 ? row : samples(13, k => row[(k + edge) % row.length])))
        carving.collider(half, span.volume / 2)
      }
    }
  }

  /** Parallel transport the section along the stalk to keep the fine ribs from spinning through the inflections. */
  stem(route: Array<Vector3>, radius: number) {
    const {carving} = this.mesh
    const line = new CatmullRomCurve3(route)
    const spans = 2 * (route.length - 1)
    carving.loft(detail => {
      const steps = 3 * spans * detail
      const {normals, binormals} = line.computeFrenetFrames(steps, false)
      return line.getSpacedPoints(steps).map((p, i) => {
        if (!i || i === steps) {
          return [p]
        }
        return circle(16 * detail, a => {
          const r = radius * (1.16 - 0.26 * i / steps) * (1 + 0.044 * cos(4 * a))
          return p.clone().addScaledVector(normals[i], r * cos(a)).addScaledVector(binormals[i], r * sin(a))
        })
      })
    }, samples(spans - 1, i => 3 * (i + 1)))
  }
}
