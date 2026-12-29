import type {Side} from './shapes.ts'
import type {Vector3} from 'three/webgpu'

import {smoothstep} from 'math'

import Cage from '../lib/Cage.ts'
import {circle, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {sides} from './shapes.ts'
import StrokedSegment from './StrokedSegment.ts'

const {cos, min, PI, sin} = Math
/** The leading and the trailing edge, by the share of the way from the shoulder to the tip. They bow by different amounts, which twists the wing. */
const outline = [
  [0, 0.206, 2.405, 0.354, 0.312, 2.364, 0.252],
  [0.1, 0.554, 2.545, 0.452, 0.553, 2.224, 0.176],
  [0.2, 0.775, 2.763, 0.432, 0.823, 2.167, 0.118],
  [0.31, 0.931, 3.164, 0.453, 1.174, 2.365, 0.189],
  [0.42, 1.002, 3.48, 0.429, 1.41, 2.773, 0.357],
  [0.54, 1.014, 3.847, 0.458, 1.526, 3.202, 0.49],
  [0.66, 1.009, 4.214, 0.427, 1.524, 3.757, 0.624],
  [0.77, 0.97, 4.536, 0.196, 1.475, 4.358, 0.591],
  [0.87, 0.908, 4.761, -0.017, 1.32, 4.62, 0.225],
  [0.94, 0.81, 4.941, -0.146, 1.061, 4.882, -0.169],
  [1, 0.658, 5.097, -0.603, 0.658, 5.097, -0.603],
]
/** the long veins, by the share of the way from the leading to the trailing edge */
const veins = [0, 0.262, 0.521, 0.782, 1]
/** the veins that cross them, by the share of the way to the tip */
const crossings = [0, 0.129, 0.248, 0.389, 0.512, 0.603, 0.693, 0.764, 0.815, 0.872, 0.947]

/** where two veins meet */
type Knot = {
  /** half as thick as it is */
  height: number
  normal: Vector3
  /** its corners of the cage, on the front and on the back */
  pair: readonly [front: number, back: number]
  point: Vector3
  /** the share of the way to the tip */
  t: number
  vein: number
}

/** The two hind wings, which leave nothing but their veins between the cells. Each of them is a single skin with 36 holes, as neighboring cells share the corners of the vein between them. */
export default class Wings extends StrokedSegment {
  override apply() {
    for (const side of sides) {
      this.lace(side)
      this.costa(side)
      this.joint(side)
    }
  }

  /** a place on the wing, by the share of the way to the tip and that from the leading to the trailing edge */
  private at(side: Side, t: number, across: number) {
    const [x, y, z, x2, y2, z2] = interpolate(outline, t)
    const middle = sin(PI * t)
    // They don’t mirror each other: the left one leans back.
    const shift = side * (0.035 * t ** 2 - 0.071 * sin(7 * t))
    const camber = middle * sin(across * PI)
    return v(
      side * (x + (x2 - x) * across + 0.052 * camber),
      y + (y2 - y) * across + shift - 0.036 * camber,
      z + (z2 - z) * across - 0.085 * camber - side * 0.189 * smoothstep(0.18, 0.732, t) * smoothstep(1.06, 0.69, t),
    )
  }

  /** the strong vein along the leading edge, which reaches into its socket under the wing case */
  private costa(side: Side) {
    this.mesh.carving.loft(detail => samples(31 * detail + 1, i => {
      // It bends into the lace and ends within it, or it would stand out beside the tip like a claw.
      const t = 0.975 * i / (31 * detail)
      const point = this.at(side, t, 0.008 + 0.34 * smoothstep(0.84, 0.98, t))
      if (i === 0 || i === 31 * detail) {
        return [point]
      }
      const along = this.at(side, t + 0.001, 0).sub(this.at(side, t - 0.001, 0)).normalize()
      const normal = this.crosswise(side, t, 0).cross(along).normalize()
      const edge = along.clone().cross(normal)
      const radius = (0.071 - 0.037 * t) * (1 - t ** 12) + 0.049 * smoothstep(0.294, 0.064, t)
      return circle(7 * detail, angle => {
        const out = radius * (1 + 0.132 * cos(3 * angle))
        return point.clone().addScaledVector(edge, out * cos(angle)).addScaledVector(normal, out * sin(angle))
      })
    }), [4, 8, 12, 16, 20, 23, 26, 29], false, 135)
  }

  /** the direction from the leading to the trailing edge */
  private crosswise(side: Side, t: number, across: number) {
    return this.at(side, t, across + 0.001).sub(this.at(side, t, across - 0.001))
  }

  /** the lump the first veins fan out from */
  private joint(side: Side) {
    this.stroke([
      [0, 0, 0],
      [0.05, 0.137, 0.142],
      [0.073, 0.16, 0.15],
      [0.106, 0.134, 0.137],
      [0.112, 0.124, 0.122],
      [0.121, 0.138, 0.144],
      [0.13, 0.129, 0.132],
      [0.169, 0, 0],
    ].map(([t, breadth, depth]) => [this.at(side, t, 0.113), breadth, depth]), {
      crease: 56,
      stations: 12,
    })
  }

  private lace(side: Side) {
    const cage = new Cage
    const knot = (t: number, across: number, vein: number): Knot => {
      const point = this.at(side, t, across)
      const up = this.at(side, t + 0.001, across).sub(this.at(side, t - 0.001, across))
      const normal = this.crosswise(side, min(0.998, t), across).cross(up).normalize().multiplyScalar(side)
      const height = (0.042 + 0.024 * (1 - across) ** 3 + 0.026 * smoothstep(0.36, 0.12, t)) * (1 - 0.44 * t)
      const front = cage.vertex(point.clone().addScaledVector(normal, height))
      const back = cage.vertex(point.clone().addScaledVector(normal, -height))
      return {
        height,
        normal,
        pair: [front, back],
        point,
        t,
        vein,
      }
    }
    // The crossings lean alternately toward the tip and toward the root.
    const net = crossings.map((at, i) => veins.map((vein, j) => {
      const free = smoothstep(0, 0.34, at) * smoothstep(1, 0.79, at)
      const wave = cos(j * PI + i * 0.86) * 0.013 + 0.008 * sin(j * 3.1 + i * 7.79)
      const t = at + free * (wave + 0.039 * sin(at * 5 + 0.52) * vein)
      const across = vein + 0.041 * sin(7.82 * at + j * 2.96) * sin(PI * vein)
      return knot(t, across, j)
    }))
    const tip = knot(1, 0.5, -1)
    const edges = new Map<string, [Knot, Knot]>
    const nameOf = ({pair: [a]}: Knot, {pair: [b]}: Knot) => (a < b ? `${a}/${b}` : `${b}/${a}`)
    const cell = (border: Array<Knot>, isOpen: boolean) => {
      const throat = border.map((node, i) => {
        if (!isOpen) {
          return node.pair
        }
        /** the way toward a neighbor, as far as the vein to the other neighbor is wide */
        const approach = (other: Knot) => {
          const way = other.point.clone().sub(node.point)
          const isCrossing = other.vein !== node.vein
          const isRim = node.vein === 0 || node.vein === veins.length - 1
          const width = node.height * (isCrossing ? (isRim ? 1.22 : 0.64) : 0.315)
          return way.multiplyScalar(min(0.35, width / way.length()))
        }
        const place = node.point.clone().add(approach(border.at(i - 1)!)).add(approach(border[(i + 1) % border.length]))
        return [1, -1].map(face => cage.vertex(place.clone().addScaledVector(node.normal, face * node.height * 0.65)))
      })
      for (const [i, a] of border.entries()) {
        const j = (i + 1) % border.length
        const b = border[j]
        const zone = nameOf(a, b)
        // What only one cell has is an edge of the wing.
        if (edges.has(zone)) {
          edges.delete(zone)
        } else {
          edges.set(zone, [a, b])
        }
        if (!isOpen) {
          continue
        }
        cage.face([a.pair[0], b.pair[0], throat[j][0], throat[i][0]], zone)
        cage.face([throat[i][0], throat[j][0], throat[j][1], throat[i][1]], zone)
        cage.face([b.pair[1], a.pair[1], throat[i][1], throat[j][1]], zone)
      }
      if (!isOpen) {
        const zone = border.includes(tip) ? 'tip' : 'root'
        cage.face(border.map(({pair}) => pair[0]), zone)
        cage.face(border.map(({pair}) => pair[1]).toReversed(), zone)
      }
    }
    for (let i = 1; i < net.length; i++) {
      const [a, b] = [net[i - 1], net[i]]
      for (let j = 1; j < veins.length; j++) {
        const border = [a[j - 1], a[j]]
        // The free edge is scalloped, with a point in the middle of every cell.
        if (j === veins.length - 1 && i > 1) {
          border.push(knot(0.42 * a[j].t + 0.58 * b[j].t, 1.082, j))
        }
        border.push(b[j], b[j - 1])
        cell(border, i > 1)
      }
    }
    for (let j = 1; j < veins.length; j++) {
      cell([net.at(-1)![j - 1], net.at(-1)![j], tip], false)
    }
    for (const [name, [a, b]] of edges) {
      const zone = a.t === 1 || b.t === 1 ? 'tip' : (a.t < 0.12 && b.t < 0.12 ? 'root' : name)
      cage.face([b.pair[0], a.pair[0], a.pair[1], b.pair[1]], zone)
    }
    cage.carve(this.mesh.carving, {crease: 126})
  }
}
