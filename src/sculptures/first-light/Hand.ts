import type {Vector3} from 'three/webgpu'

import {clamp} from 'math'

import Cage from '../lib/Cage.ts'
import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, samples, v} from '../lib/sections.ts'

const {cos, sin, sqrt, abs} = Math
export default class Hand extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const cage = new Cage
    // Wrist to distal crease. At the thumb remove four faces, not a whole slice: the remaining skin becomes the web of the thumb.
    const palm = [
      // height, lateral offset, depth, width radius, thickness radius, cupping, thenar pad
      [0.082, -0.15, 0.04, 0.557, 0.421, 0, 0],
      [0.55, -0.014, 0.054, 0.505, 0.398, 0, 0],
      [1.055, 0.168, 0.036, 0.447, 0.317, 0, 0],
      [1.332, 0.213, -0.016, 0.453, 0.313, 0.027, 0],
      [1.49, 0.2, -0.061, 0.487, 0.321, 0.037, 0.065],
      [1.631, 0.193, -0.123, 0.522, 0.331, 0.042, 0.123],
      [1.979, 0.184, -0.252, 0.607, 0.324, 0.098, 0.216],
      [2.318, 0.19, -0.392, 0.692, 0.279, 0.13, 0.142],
      [2.544, 0.191, -0.45, 0.739, 0.256, 0.139, 0.017],
      [2.75, 0.186, -0.485, 0.766, 0.311, 0.131, 0],
      [2.939, 0.18, -0.511, 0.757, 0.249, 0.107, 0],
    ]
    const contour = palm.map(([h, x, z, width, depth, cup, pad], row) => samples(20, i => {
      const side = i === 9 || i === 19
      const j = i === 19 ? -1 : (i <= 9 ? i : 18 - i)
      const front = i < 9
      const theta = (j - 4) * Math.PI / 10
      const spread = clamp((row - 3) / 5, 0, 1)
      const u = sin(theta) * (1 - spread) + spread * (side ? Math.sign(j) : (j - 4) * 0.227)
      const fullness = sqrt(Math.max(0, 1 - u ** 2))
      const section = side ? 0 : fullness + spread * ((abs(u) > 0.9 ? 0.61 : 0.913) - fullness)
      const tendon = row >= 2 && !side ? (j % 2 ? 1 : -1) * (front ? 0.044 * spread ** 4 : (row === 9 ? 0.075 : 0.038)) : 0
      const mound = front ? pad * Math.exp(-(((u + 0.47) / 0.421) ** 2)) : 0
      const offset = (front ? 1 : -1) * (depth * section + tendon) + cup * u ** 2 + mound
      const arch = spread ** 3 * (0.031 - 0.184 * u ** 2 - 0.085 * u)
      return cage.vertex(v(x + width * u, h + arch + (row === 10 && j % 2 ? 0.054 : 0), z + offset))
    }))
    cage.face(contour[0].toReversed(), 'arm')
    for (let i = 1; i < contour.length; i++) {
      cage.join(contour[i - 1], contour[i], i < 4 ? 'arm' : (i < 8 ? 'heel' : 'palm'), i === 6 || i === 7 ? [19, 0] : [])
    }
    const top = contour.at(-1)!
    const webs = [top[19], cage.vertex(v(-0.15, 2.902, -0.493)), cage.vertex(v(0.18, 2.883, -0.491)), cage.vertex(v(0.531, 2.783, -0.471)), top[9]]
    const arc = (i: number) => [top[i * 2], top[i * 2 + 1], top[i * 2 + 2], webs[i + 1], top[16 - i * 2], top[17 - i * 2], top[18 - i * 2], webs[i]]
    this.finger(cage, arc(0), 0, 0.179, [v(-0.34, 2.97, -0.449), v(-0.655, 3.534, -0.539), v(-0.782, 3.99, -0.363), v(-0.753, 4.309, -0.105)])
    this.finger(cage, arc(1), 1, 0.187, [v(0.01, 3.01, -0.52), v(0.115, 3.698, -0.761), v(0.188, 4.18, -0.699), v(0.201, 4.518, -0.489)])
    this.finger(cage, arc(2), 2, 0.172, [v(0.351, 2.958, -0.49), v(0.702, 3.568, -0.554), v(0.869, 3.94, -0.321), v(0.903, 4.143, -0.037)])
    this.finger(cage, arc(3), 3, 0.147, [v(0.701, 2.82, -0.35), v(1.122, 3.213, -0.261), v(1.285, 3.433, -0.027), v(1.308, 3.529, 0.234)])
    const [a, b, c] = contour.slice(5, 8)
    const socket = [a[1], b[1], c[1], c[0], c[19], b[19], a[19], a[0]]
    this.finger(cage, socket, 4, 0.229, [v(-0.251, 2.01, 0.157), v(-0.541, 2.285, 0.441), v(-0.521, 2.676, 0.684), v(-0.249, 3.018, 0.627)])
    cage.carve(carving)
  }

  /** Each finger grows out of an octagonal opening in the same cage. The center line bends at the two joints; cross sections turn gradually through the bend. */
  finger(cage: Cage, start: Array<number>, digit: number, radius: number, path: Array<Vector3>) {
    const {carving} = this.mesh
    const thumb = digit === 4
    const directions = path.slice(1).map((p, i) => p.clone().sub(path[i]).normalize())
    const frame = (t: number) => {
      const k = Math.min(2, Math.floor(t))
      const p = path[k].clone().lerp(path[k + 1], t - k)
      const dir = directions[k].clone()
      if (t - k > 0.73 && k < 2) {
        dir.lerp(directions[k + 1], (t - k - 0.73) / 0.54)
      }
      if (t - k < 0.27 && k > 0) {
        dir.lerp(directions[k - 1], (k - t + 0.27) / 0.54)
      }
      dir.normalize()
      const nail = thumb ? v(-1, 0, -0.5 + t * 0.68) : v((digit - 1.5) * 0.23, 0, -1)
      const width = nail.cross(dir).normalize()
      return {
        p,
        width,
        back: dir.cross(width),
      }
    }
    // Height along the three bones, half-width, pad and dorsal offsets.
    const sections = [[0.21, 1.06, 1.14, 1.08], [0.56, 0.92, 1.06, 1], [0.83, 1, 1.02, 1], [0.95, 1.02, 0.75, 1.09], [1.035, 1.02, 1.02, 1.105], [1.19, 0.931, 1, 1.012], [1.54, 0.836, 0.95, 0.836], [1.83, 0.878, 0.9, 0.858], [1.95, 0.89, 0.693, 0.9], [2.05, 0.89, 0.958, 0.919], [2.27, 0.857, 0.979, 0.791], [2.58, 0.81, 1.043, 0.67], [2.81, 0.693, 0.906, 0.607], [2.965, 0.441, 0.577, 0.398]]
    let last = start
    for (const [t, r, pad, dorsal] of sections.slice(thumb ? 1 : 0)) {
      const {p, width, back} = frame(t)
      const ring = circle(8, a => {
        const x = sin(a - Math.PI / 4)
        const y = -cos(a - Math.PI / 4)
        const flatten = t > 2.2 && y > 0 ? 0.126 : 0.052
        const height = y * (y < 0 ? pad : dorsal) + Math.sign(y) * flatten * sin(2 * (a - Math.PI / 4)) ** 2
        return cage.vertex(p.clone().addScaledVector(width, radius * r * x * (1 + 0.13 * y * y)).addScaledVector(back, height * radius))
      })
      cage.join(last, ring, `${digit}:${last === start ? 0 : Math.ceil(t)}`)
      last = ring
    }
    cage.face(last, `${digit}:3`)
    // Lenticular nail, arched across the finger and rounded at the cuticle.
    carving.loft(detail => samples(9 * detail + 1, i => {
      const t = i / (9 * detail)
      const {p, width, back} = frame(2.237 + t * 0.707)
      const span = (4 * t * (1 - t)) ** 0.285
      return circle(t === 0 || t === 1 ? 1 : 16 * detail, a => {
        const x = span * sin(a) * 0.575
        return p.clone().addScaledVector(width, x * radius).addScaledVector(back, radius * (0.733 - t * 0.206 + span * 0.195 * cos(a) - 0.52 * x * x))
      })
    }))
  }
}

