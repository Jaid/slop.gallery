import type {Section} from '../lib/sections.ts'

import {smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {between, circle, curve, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {bell} from './Portrait.ts'

const {abs, cos, max, PI, sign, sin} = Math
const shoulders = [
  // Height, breadth, depth, drift to the side and back, drop of the shoulder.
  [0.38, 0.66, 0.52, 0, 0, 0],
  [0.76, 1.08, 0.73, 0, 0, 0.04],
  [1.01, 1.234, 0.72, 0, -0.01, 0.103],
  [1.169, 1.279, 0.674, 0.007, -0.035, 0.12],
  [1.259, 1.212, 0.624, 0.015, -0.049, 0.135],
  [1.311, 1.084, 0.6, 0.024, -0.075, 0.125],
  [1.345, 0.935, 0.568, 0.032, -0.103, 0.091],
  [1.383, 0.763, 0.539, 0.046, -0.126, 0.065],
  [1.448, 0.594, 0.511, 0.064, -0.156, 0.041],
  [1.535, 0.49, 0.498, 0.089, -0.162, 0.027],
  [1.661, 0.443, 0.506, 0.116, -0.166, 0.014],
  [1.792, 0.441, 0.516, 0.136, -0.152, 0],
  [1.942, 0.468, 0.56, 0.151, -0.118, 0],
  [2.148, 0.53, 0.577, 0.144, -0.092, 0],
  [2.4, 0.49, 0.52, 0.117, -0.045, 0],
]
// A section through a pleat, from inside the foot up to the turnover and back down to the lining. Share of the fall, relief and depth of the groove.
const rolls = [
  [0, -0.048, 0],
  [0.117, 0.026, 0.035],
  [0.248, 0.051, 0.094],
  [0.437, 0.05, 0.156],
  [0.636, 0.034, 0.174],
  [0.719, 0.008, 0.121],
  [0.749, -0.036, 0.081],
  [0.756, 0.01, 0.077],
  [0.782, 0.054, 0.063],
  [0.847, 0.054, 0.032],
  [0.88, 0.005, 0.012],
  [0.91, -0.018, 0.013],
  [0.927, 0.057, 0.028],
  [0.959, 0.097, 0.027],
  [0.991, 0.067, 0.02],
  [1.01, 0.022, 0.007],
  [1.006, -0.06, 0],
  [0.958, -0.192, 0],
  [0.824, -0.313, 0],
]

export default class Bust extends CarvedSegment {
  override apply() {
    this.term()
    this.neck()
    this.drape()
    this.spine()
  }

  /** A plain band between the two bevels. In Cinematic there is room for a Greek key. */
  protected band(detail: number, bottom: number, top: number, radius: number): Array<Section> {
    return samples(detail + 1, i => circle(40 * detail, a => this.footPoint(radius, a, bottom + (top - bottom) * i / detail)))
  }

  drape() {
    const {carving} = this.mesh
    const cloth = (detail: number) => curve(rolls, detail, {crease: 70}).map(([t, roll, fold]) => {
      const [width, depth] = interpolate([
        [0, 0.899, 0.809],
        [0.264, 1.214, 0.937],
        [0.581, 1.397, 0.962],
        [0.717, 1.421, 0.897],
        [0.878, 1.334, 0.793],
        [1.02, 1.114, 0.681],
      ], t)
      return circle(20 * 4 * detail, (_, index) => {
        const line = Math.floor(index / (detail * 4))
        const u = between([0, 0.189, 0.464, 0.784, 1], index / detail - 4 * line)
        const a = (line + u) * PI / 10
        // The gathering fans out from the base. Narrow folds climb over the shoulders, broad ones draw together at the collar.
        const turn = a + 0.664 * (t - 1) + 0.176 * sin(3 * a + 0.6) * (1 - t) + 0.137 * t * sin(4 * a + 0.719) - 0.147 * sin(PI * t + 2 * a)
        const c = cos(turn)
        const s = sin(turn)
        const high = 1.439 - 0.179 * s - (0.208 + 0.306 * c) * c ** 2 + 0.066 * sin(3 * turn + 0.62) - 0.086 * sin(turn * 2 + 0.46)
        const pull = 0.15 * sin(2 * turn + 0.57) + 0.047 * cos(4 * turn)
        const tensed = t + pull * sin(PI * t) + 0.047 * sin(2 * PI * t) * sin(turn - 1)
        const crest = (1 - abs(u * 2 - 1) ** 2.71) ** 0.68
        const drape = (crest - 0.774) * (0.81 + 0.218 * sin(7 * a + 3 * t) + 0.147 * cos(11 * a - 2 * t))
        const curl = 0.021 * sin(4 * a + 1.3 * t + 0.5) + 0.025 * cos(8 * a - 2 * t)
        const reach = roll * (1 - 0.41 * sin(4 * turn + 1)) + fold * drape + curl * smoothstep(0, 0.632, t)
        const y = 0.37 + tensed * (high - 0.37) + 0.019 * sin(6 * turn + 3 * t)
        return v((width + reach) * s, y, (depth + reach) * c + 0.104 * s * t - 0.035 * t)
      })
    })
    // Close the lining inside the coat, clear of the exposed breast.
    const coarse = cloth(1)
    const fine = carving.detail === 1 ? coarse : cloth(carving.detail)
    const core = v(0, 0.742, 0)
    const sole = v(0, 0.38, 0)
    carving.weave([[sole], ...fine, [core]], {crease: 87})
    // Keep the low neckline open. Each pleat has a lower and an upper piece, meeting at the first deep tuck.
    for (let i = 0; i < coarse[0].length; i += 4) {
      const strip = coarse.map(row => samples(5, j => row[(i + j) % row.length]))
      carving.collider([core, sole, ...strip.slice(0, 7).flat()])
      carving.collider([core, ...strip.slice(6).flat()])
    }
  }

  protected footPoint(radius: number, angle: number, height: number) {
    return v(1.075 * radius * sin(angle), height, radius * cos(angle))
  }

  /** The head and shoulders turn in opposite directions. The clavicles and sternal tendons are modeled into the surface, not laid over it. */
  neck() {
    this.mesh.carving.loft(detail => [
      [v(0, 0.38, 0)],
      ...curve(shoulders, detail).map(([y, w, d, x, z, drop]) => circle(40 * detail, turn => {
        const c = cos(turn)
        const s = sin(turn)
        const pit = abs(s * w - 0.056)
        const h = y - s * drop
        const tendon = bell(abs(s - 0.183) - (0.165 + 0.968 * (y - 1.295)), 0.136) * bell(y - 1.67, 0.338)
        const collar = bell(y - 1.217 - 0.086 * sin(3 * pit), 0.066) * (1 - bell(pit, 0.094))
        const throat = 0.032 * bell(s - 0.301, 0.223) * bell(y - 1.677, 0.167)
        const hollow = -0.051 * bell(pit, 0.087) * bell(h - 1.245, 0.075)
        const rise = max(0, c) * (0.063 * tendon + 0.063 * collar + throat + hollow) - max(0, -c) ** 1.6 * 0.27 * bell(y - 1.79, 0.33)
        return v(x + (w + rise) * s, h, z + d * c + 0.123 * s + rise * c)
      })),
      [v(0.117, 2.4, -0.045)],
    ], [3, 5, 8, 11])
  }

  /** Behind the living throat a stack of cervical vertebrae. Each is a drum with a waist between two raised rims, from which a process reaches out to either side. */
  spine() {
    const {carving} = this.mesh
    const body = [[-0.074, 0], [-0.067, 0.84], [-0.042, 1], [0, 0.88], [0.042, 1], [0.067, 0.84], [0.074, 0]]
    for (let i = 0; i < 5; i++) {
      const level = 1.372 + i * 0.151
      const depth = 0.545 + 0.057 * sin(i * 0.816)
      const yaw = 0.14 + 0.021 * i
      carving.loft(detail => curve(body, detail).map(([h, r]) => circle(r ? 18 * detail : 1, a => {
        const process = smoothstep(0.84, 0.97, abs(sin(a)))
        const shoulder = smoothstep(0.62, 0.86, abs(sin(a)))
        // Its end is round, not hollow like the drum.
        const x = sign(sin(a)) * (abs(sin(a)) ** 0.62 * r * (0.166 - 0.006 * i) + 0.125 * process * cos(PI / 2 * h / 0.074))
        const out = 0.178 * r * sign(cos(a)) * abs(cos(a)) ** 0.75 - 0.055 * process
        return v(0.028 + x - yaw * out, level + h * (1 - 0.44 * shoulder) - 0.022 * process + x * (0.088 + 0.022 * i), -depth - out - x * yaw)
      })))
    }
  }

  /** A low spreading foot with a chased ovolo and a sharply undercut scotia. */
  term() {
    const {carving} = this.mesh
    const courses = [
      [0, 1.083],
      [0.033, 1.12],
      [0.105, 1.12],
      [0.119, 1.104],
      [0.128, 1.043],
      [0.16, 1.062],
      [0.179, 1.048],
      [0.191, 0.981],
      [0.235, 0.932],
      [0.281, 0.918],
      [0.304, 0.954],
      [0.325, 0.969],
      [0.345, 0.951],
      [0.35, 0.843],
    ]
    carving.foot(detail => {
      const rim = curve(courses, detail, {crease: 41}).map(([y, r]) => circle(40 * detail, a => this.footPoint(r, a, y)))
      rim.splice(detail, detail + 1, ...this.band(detail, courses[1][0], courses[2][0], courses[1][1]))
      return [[v(0, 0, 0)], ...rim, [v(0, 0.35, 0)]]
    }, [5, 10])
    // The gadroons twist up into the folds, each with a little vein in its crown in Cinematic.
    carving.loft(detail => [
      [v(0, 0.325, 0)],
      ...curve([[0.324, 0.856, 0], [0.35, 0.963, 0.055], [0.392, 0.973, 0.074], [0.437, 0.943, 0.058], [0.49, 0.826, 0.013]], detail)
        .map(([y, r, depth]) => circle(24 * 3 * detail, a => {
          const q = ((1 - cos(24 * a)) * 0.5) ** 0.42
          const radius = r + depth * (q - 0.086 * q ** 21)
          const turn = a + 0.48 * (y - 0.325)
          return this.footPoint(radius, turn, y)
        })),
      [v(0, 0.49, 0)],
    ])
  }
}
