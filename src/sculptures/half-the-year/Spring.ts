import {smoothstep} from 'math'

import {between, circle, curve, samples, v} from '../lib/sections.ts'
import Solid from '../lib/Solid.ts'
import {interpolate} from '../lib/track.ts'
import Nose, {columns, rows} from './Nose.ts'
import Portrait, {bell, sides} from './Portrait.ts'

const {abs, cos, exp, max, min, PI, sin} = Math
// Half breadth, center of the ear, facial plane and nape at each height.
const outline = [
  [-1.17, 0, 0.856, 0.856, 0.856],
  [-1.141, 0.166, 0.82, 1.005, 0.584],
  [-1.085, 0.287, 0.765, 1.088, 0.231],
  [-1.015, 0.39, 0.644, 1.105, 0.04],
  [-0.91, 0.507, 0.484, 1.058, -0.21],
  [-0.737, 0.639, 0.256, 1.083, -0.39],
  [-0.6, 0.714, 0.108, 1.092, -0.53],
  [-0.43, 0.774, 0.05, 1.055, -0.61],
  [-0.245, 0.806, 0, 1.03, -0.68],
  [-0.08, 0.812, -0.025, 1.02, -0.72],
  [0.045, 0.808, -0.045, 1.048, -0.73],
  [0.24, 0.811, -0.055, 1.075, -0.72],
  [0.49, 0.824, -0.03, 1.056, -0.65],
  [0.69, 0.792, -0.01, 1.01, -0.58],
  [0.88, 0.718, 0.02, 0.91, -0.46],
  [1.06, 0.548, 0.046, 0.735, -0.32],
  [1.195, 0.312, 0.1, 0.51, -0.18],
  [1.255, 0, 0.165, 0.165, 0.165],
]
// A profile through the lids. A sheltered groove under the arch of the orbit, a full upper lid and a fine dark line where the lids touch.
const lids = [
  [-0.197, 0],
  [-0.146, 0.002],
  [-0.111, 0.003],
  [-0.086, 0.021],
  [-0.073, 0.023],
  [-0.061, 0.003],
  [-0.055, 0.033],
  [-0.048, 0.059],
  [-0.035, 0.058],
  [0.012, 0.065],
  [0.055, 0.053],
  [0.092, 0.011],
  [0.104, 0.003],
  [0.132, 0.008],
  [0.16, 0.009],
  [0.207, 0],
]
// A double bow above a single one. The second column is the profile at rest, the third the strength of the bow at each station.
const lips = [
  [-0.933, 0, 0],
  [-0.895, -0.014, -0.45],
  [-0.865, -0.003, -0.73],
  [-0.834, 0.077, -0.63],
  [-0.798, 0.106, -0.32],
  [-0.766, 0.096, 0],
  [-0.751, 0.06, 0],
  [-0.736, 0.018, 0],
  [-0.72, 0.077, 0.14],
  [-0.696, 0.098, 0.28],
  [-0.663, 0.086, 0.65],
  [-0.631, 0.045, 1],
  [-0.599, 0.022, 0.7],
  [-0.55, 0.008, 0.15],
  [-0.514, 0, 0],
]
const stations = [...columns, 0.368, 0.419, 0.477, 0.535, 0.591, 0.646, 0.701, 0.751, 0.792, 0.852, 0.929, 1.023, 1.139, 1.27, 1.418, PI / 2]
const behind = 6

/** how far a feature moves a place on the face up and out */
type Shift = [up: number, out: number]

/** The malar bone sits high and catches the light. Below it, the cheek hollows toward the corner of the mouth. */
const cheek = (x: number, y: number) => 0.048 * bell(y + 0.222, 0.256) * bell(x - 0.457, 0.166)
  - 0.016 * bell(x - 0.535, 0.175) * bell(y + 0.532, 0.21)
  - 0.012 * bell(x - 0.265 - 0.31 * (-y - 0.48), 0.061) * bell(y + 0.56, 0.156)
  - 0.009 * bell(x - 0.237, 0.075) * bell(y + 0.98, 0.113)
/** Philtrum, lips and the tubercle of the upper one. The corners rise by different amounts. */
const mouth = (x: number, y: number, side: number, [profile, bow]: Array<number>): Shift => {
  if (y <= -1.05 || y >= -0.446) {
    return [0, 0]
  }
  const r = min(1, x / 0.242)
  const cupid = bell(x - 0.084, 0.051)
  const dip = bell(x, 0.067)
  const parting = bell(y + 0.736, 0.122)
  return [
    (1 - smoothstep(0.23, 0.36, x)) * ((0.01 * cupid - 0.007 * dip + (0.006 + 0.004 * side) * r ** 2) * parting + bow * (0.015 * cupid - 0.052 * r ** 2)),
    profile * (1 - r ** 1.927) ** 1.29 * (1 - 0.11 * bell(y + 0.698, 0.04) * cupid)
      - 0.017 * bell(x - 0.231, 0.03) * bell(y + 0.736, 0.027)
      - 0.024 * bell(x - 0.176, 0.069) * bell(y + 0.736, 0.015)
      + (0.022 * cupid - 0.015 * dip) * bell(y + 0.593, 0.052),
  ]
}
/** The orbit with the ball of the eye behind a closed lid. A longer fold at the outer corner and a high arched brow with no drawn-on eyebrow. */
const eye = (x: number, y: number, facing: number, [lid]: Array<number>): Shift => {
  if (y <= -0.582 || y >= 0.81) {
    return [0, 0]
  }
  const u = (x - 0.36) / 0.197
  const socket = bell(x - 0.328, 0.212)
  const inner = (1 - smoothstep(0.51, 0.68, x)) * smoothstep(0.052, 0.183, x)
  return [
    inner * ((0.074 * (1 - bell(u, 0.814)) + 0.006 * min(1, max(-1, u)) - 0.009) * bell(y + 0.056, 0.109) + (0.047 * bell(u - 0.16, 0.76) - 0.013) * bell(y - 0.16, 0.153)),
    socket * (0.048 * bell(y + 0.011, 0.125) - 0.067 * bell(y - 0.066, 0.162))
      + lid * exp(-((u / 0.94) ** 4))
      - 0.008 * bell(y + 0.061, 0.012) * bell(x - 0.51, 0.063)
      + 0.032 * bell(x - 0.32, 0.28) * bell(y - 0.222, 0.097)
      - 0.041 * smoothstep(0.42, 0.68, x) * facing * bell(y - 0.117, 0.2),
  ]
}

/** A living mask carved from a single surface, including nostrils, lips and eyelids. */
export default class Spring extends Portrait {
  override apply() {
    this.mask()
    this.expression()
  }

  /** The slightly raised inside corners of the brows and a single tear, still hanging from the lower lid. Set their roots into the actual planes of the carving, even at the coarser finish. */
  private expression() {
    const {carving} = this.mesh
    const skin = new Solid(carving.parts.at(-1)!)
    const outward = v(0, 0, 1).applyEuler(this.pose)
    const surface = (x: number, y: number) => skin.reach(this.at(x, y, 0.49), outward)!
    const {detail} = carving
    const brow = curve([[-1, -0.25], [-0.65, 0.041], [-0.248, 0.337], [0.15, 0.279], [0.789, 0.026], [1.13, -0.3], [0, -0.438]], detail, {closed: true})
    for (const side of sides) {
      const shape = [[0.081, 0.206, 0], [0.172, 0.223, 0.029], [0.238, 0.236, 0.041], [0.394, 0.249, 0.036], [0.501, 0.242, 0.028], [0.573, 0.21, 0.021], [0.624, 0.159, 0]]
      carving.weave(curve(shape, 2 * detail).map(([x, y, w]) => {
        if (!w) {
          return [surface(side * x, y).addScaledVector(outward, -0.002)]
        }
        return brow.map(([height, lift]) => surface(side * x, y + w * height).addScaledVector(outward, w * lift - 0.002))
      }), {crease: 85})
    }
    const drop = [
      [-0.076, -0.295, 0],
      [-0.097, -0.301, 0.02],
      [-0.144, -0.311, 0.016],
      [-0.177, -0.32, 0.012],
      [-0.229, -0.335, 0.013],
      [-0.267, -0.35, 0.017],
      [-0.335, -0.369, 0.025],
      [-0.378, -0.386, 0.042],
      [-0.402, -0.392, 0.047],
      [-0.424, -0.396, 0.041],
      [-0.439, -0.398, 0.028],
      [-0.448, -0.399, 0],
    ]
    carving.weave(curve(drop, detail).map(([y, x, r]) => circle(r ? 14 * detail : 1, angle => {
      const up = 0.006 * (r / 0.05) ** 2 - 0.003
      return surface(x + r * cos(angle), y).addScaledVector(outward, up + r * sin(angle))
    })), {crease: 86})
  }

  private mask() {
    // The stations crowd in around the nostrils, at the parting of the lips and along the lashes.
    const heights = [
      -1.17,
      -1.147,
      -1.104,
      -1.035,
      -0.961,
      ...lips.slice(0, -1).map(row => row[0]),
      ...rows,
      ...lids.slice(1).map(row => row[0]),
      0.301,
      0.45,
      0.66,
      0.86,
      1.086,
      1.156,
      1.217,
      1.255,
    ]
    const count = stations.length - 1 + behind
    const nose = new Nose((turn, y) => interpolate(outline, y)[0] * sin(turn))
    this.mesh.carving.loft(detail => samples((heights.length - 1) * detail + 1, i => {
      const y = between(heights, i / detail)
      const [width, ear, front, back] = interpolate(outline, y)
      if (i === 0 || i === (heights.length - 1) * detail) {
        return [this.at(0, y, ear)]
      }
      const lip = interpolate(lips, y)
      const lid = interpolate(lids, y)
      // The face is flatter above the cheekbones, falling away toward the temples.
      const fullness = 0.068 + 0.147 * bell(y + 0.222, 0.256)
      return samples(count * detail * 2, k => {
        const step = k / detail - count
        const turn = abs(step) < stations.length - 1 ? between(stations, abs(step)) : PI - (count - abs(step)) * PI / (2 * behind)
        const side = step < 0 ? -1 : 1
        const x = width * sin(turn)
        const facing = cos(turn)
        if (facing <= 1e-8) {
          return this.at(side * x, y, ear + (ear - max(-0.177, back)) * facing)
        }
        const place = v(side * x, y, ear + (front - ear) * facing * (1 + sin(turn) ** 2 * fullness) + cheek(x, y))
        for (const [up, out] of [mouth(x, y, side, lip), eye(x, y, facing, lid)]) {
          place.y += up
          place.z += out
        }
        return this.incline(place.add(nose.pull(side * turn, y)))
      })
    }), [4, 10, 20, 29, 36, 41, 45], false, 92, {sheared: true})
  }
}
