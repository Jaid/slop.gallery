import type {Point} from './Portrait.ts'

import {Quaternion} from 'three/webgpu'

import Path from '../lib/Path.ts'
import {circle, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import Portrait, {sides} from './Portrait.ts'

const {abs, cos, floor, PI, sin} = Math

/** A lock, broad in the middle, combed into flutes and drawn out to a point. */
type Tress = {
  flat: number
  flutes: number
  normal: Point
  steps: number
  /** centerline and girth, from the roots toward the tip */
  sweep: Array<[...Point, number]>
  twist: number
}

export default class Tresses extends Portrait {
  override apply() {
    // Beside the spine, one lock is tucked into the collar and the other one curls up on it.
    const tuck: Tress['sweep'] = [
      [-0.61, -1.296, -0.43, 0.19],
      [-0.598, -1.489, -0.261, 0.15],
      [-0.613, -1.693, -0.158, 0.115],
      [-0.635, -1.88, -0.081, 0.07],
      [-0.661, -2.049, -0.021, 0],
    ]
    const scroll: Tress['sweep'] = [
      [0.597, -1.632, -0.552, 0.19],
      [0.459, -1.862, -0.625, 0.16],
      [0.244, -1.89, -0.65, 0.125],
      [0.109, -1.728, -0.646, 0.09],
      [0.21, -1.556, -0.629, 0.064],
      [0.358, -1.639, -0.598, 0.045],
      [0.313, -1.758, -0.608, 0],
    ]
    for (const s of sides) {
      // A low part over the left eye. The hair sweeps up over the temples and tumbles behind the ears, quilting over the join between the two heads.
      this.lock({
        normal: [0, 0.35, 1],
        flat: 0.79,
        steps: 32,
        flutes: 6,
        twist: s * 0.36,
        sweep: [
          [0.148, 0.79, 0.755, 0],
          [0.145 + 0.065 * s, 0.89, 0.904, 0.165],
          [0.12 + 0.283 * s, 0.998, 0.895, 0.207],
          [0.086 + 0.56 * s, 0.877, 0.789, 0.223],
          [0.75 * s, 0.588, 0.59, 0.259],
          [0.781 * s, 0.302, 0.417, 0.26],
          [0.834 * s, 0.155, 0.218, 0.237],
          [0.882 * s, -0.182, 0.214, 0.244],
          [0.757 * s, -0.527, 0.317, 0.248],
          [0.711 * s, -0.852, 0.254, 0.26],
          [0.835 * s, -1.157, 0.141, 0.251],
          [0.766 * s, -1.392, 0.115, 0.193],
          [0.491 * s, -1.58, 0.291, 0.128],
          [0.291 * s, -1.885, 0.459, 0],
        ],
      })
      this.lock({
        normal: [0, 1, 0.2],
        flat: 0.782,
        steps: 29,
        flutes: 7,
        twist: -0.29 * s,
        sweep: [
          [0.07 - 0.398 * s, 0.918, 0.449, 0],
          [0.07 - 0.18 * s, 1.153, 0.531, 0.281],
          [0.034 + 0.339 * s, 1.189, 0.493, 0.38],
          [0.763 * s, 0.981, 0.232, 0.371],
          [0.961 * s, 0.607, 0.087, 0.333],
          [0.862 * s, 0.215, -0.094, 0.39],
          [0.903 * s, -0.115, -0.161, 0.383],
          [0.876 * s, -0.437, -0.051, 0.351],
          [0.701 * s, -0.837, 0.035, 0.391],
          [0.758 * s, -1.158, -0.179, 0.396],
          [0.657 * s, -1.46, -0.19, 0.315],
          [0.565 * s, -1.667, 0.032, 0.238],
          [0.487 * s, -1.883, 0.181, 0.128],
          [0.421 * s, -2.119, 0.206, 0],
        ],
      })
      this.lock({
        normal: [0, 0.4, -1],
        flat: 0.732,
        steps: 34,
        flutes: 6,
        twist: 0.55 * s,
        sweep: [
          [0.086 - 0.455 * s, 1.036, 0.107, 0],
          [0.086 - 0.092 * s, 1.215, -0.088, 0.202],
          [0.086 + 0.38 * s, 1.192, -0.333, 0.266],
          [0.665 * s, 0.908, -0.479, 0.313],
          [0.785 * s, 0.556, -0.565, 0.28],
          [0.776 * s, 0.3, -0.432, 0.25],
          [0.893 * s, -0.054, -0.406, 0.27],
          [0.918 * s, -0.369, -0.543, 0.202],
          [0.807 * s, -0.691, -0.399, 0.175],
          [0.702 * s, -0.986, -0.32, 0.21],
          ...s > 0 ? scroll : tuck,
        ],
      })
    }
    this.flyaways()
  }

  flyaways() {
    // The part on the light side, which escapes over her shoulder in a long falling S and curls up on the coat.
    this.lock({
      normal: [0, 0.3, 1],
      flat: 0.688,
      steps: 44,
      flutes: 5,
      twist: -0.77,
      sweep: [
        [0.185, 0.745, 0.838, 0],
        [0.046, 0.824, 0.994, 0.089],
        [-0.269, 0.796, 1.039, 0.124],
        [-0.561, 0.624, 0.901, 0.12],
        [-0.694, 0.378, 0.7, 0.103],
        [-0.869, 0.261, 0.552, 0.129],
        [-0.954, 0.1, 0.501, 0.168],
        [-0.97, -0.27, 0.557, 0.18],
        [-0.839, -0.593, 0.664, 0.144],
        [-0.844, -0.809, 0.735, 0.129],
        [-1.066, -1.021, 0.809, 0.158],
        [-1.355, -1.303, 0.829, 0.147],
        [-1.405, -1.563, 0.862, 0.116],
        [-1.461, -1.687, 0.876, 0.108],
        [-1.484, -1.782, 1.038, 0.092],
        [-1.351, -1.797, 1.174, 0.076],
        [-1.177, -1.722, 1.185, 0.06],
        [-1.1, -1.622, 1.047, 0.046],
        [-1.198, -1.592, 0.962, 0.034],
        [-1.319, -1.661, 0.973, 0.024],
        [-1.288, -1.702, 1.047, 0],
      ],
    })
    // A loop clear of the shaded cheek.
    this.lock({
      normal: [0.2, 0, 1],
      flat: 0.76,
      steps: 34,
      flutes: 5,
      twist: 0.93,
      sweep: [
        [0.364, 0.817, 0.634, 0],
        [0.65, 0.692, 0.744, 0.119],
        [0.688, 0.418, 0.653, 0.133],
        [0.766, 0.202, 0.576, 0.101],
        [0.95, 0.04, 0.495, 0.142],
        [0.94, -0.29, 0.551, 0.127],
        [0.758, -0.552, 0.672, 0.111],
        [0.784, -0.797, 0.797, 0.098],
        [0.933, -1.034, 0.773, 0.126],
        [0.939, -1.342, 0.634, 0.131],
        [0.808, -1.621, 0.541, 0.113],
        [0.46, -1.731, 0.642, 0.086],
        [0.31, -1.583, 0.67, 0.062],
        [0.344, -1.413, 0.693, 0.043],
        [0.507, -1.371, 0.644, 0.03],
        [0.624, -1.463, 0.393, 0],
      ],
    })
    // Twinned eddies on the far side.
    this.lock({
      normal: [1, 0, -0.5],
      flat: 0.73,
      steps: 29,
      flutes: 5,
      twist: -1.35,
      sweep: [
        [0.53, 1.02, -0.3, 0],
        [0.787, 0.988, -0.119, 0.105],
        [0.986, 0.826, -0.226, 0.159],
        [1.035, 0.462, -0.394, 0.143],
        [0.931, 0.144, -0.605, 0.128],
        [0.861, -0.12, -0.635, 0.127],
        [1.044, -0.434, -0.56, 0.125],
        [1.088, -0.679, -0.394, 0.136],
        [1.042, -0.924, -0.336, 0.162],
        [0.794, -1.113, -0.429, 0.142],
        [0.682, -1.398, -0.533, 0.123],
        [0.83, -1.603, -0.453, 0.096],
        [0.934, -1.59, -0.127, 0.055],
        [0.83, -1.443, 0, 0],
      ],
    })
    this.lock({
      normal: [-1, 0, 0],
      flat: 0.81,
      steps: 31,
      flutes: 5,
      twist: 0.45,
      sweep: [
        [-0.659, 0.922, 0.299, 0],
        [-0.972, 0.675, 0.313, 0.081],
        [-1.132, 0.397, 0.252, 0.105],
        [-1.222, 0.056, 0.172, 0.156],
        [-1.278, -0.29, 0.146, 0.161],
        [-1.238, -0.627, 0.071, 0.133],
        [-1.105, -0.937, -0.045, 0.15],
        [-0.868, -1.165, -0.159, 0.143],
        [-0.785, -1.421, -0.314, 0.126],
        [-0.929, -1.615, -0.382, 0.094],
        [-1.152, -1.594, -0.292, 0.07],
        [-1.253, -1.407, -0.227, 0.049],
        [-1.11, -1.244, -0.336, 0.037],
        [-0.98, -1.322, -0.382, 0],
      ],
    })
  }

  /** Carry an oval along each lock by parallel transport, then spin it a little as it falls. Thin cuts open out into broad convex bands of different widths. */
  lock({sweep, normal, steps, flutes, flat, twist}: Tress) {
    const {carving} = this.mesh
    const points = sweep.map(([x, y, z]) => this.at(x, y, z))
    const guide = v(...normal).applyEuler(this.pose)
    const path = new Path(points, [guide, guide])
    let distance = 0
    const girths = points.map((p, i) => {
      if (i) {
        distance += p.distanceTo(points[i - 1])
      }
      return [distance, sweep[i][3]]
    })
    const pieces = Math.round(path.length / 0.366)
    carving.loft(detail => {
      const axes = path.at(0)
      // A coarse loop cuts the corners off the round bands. Give the lock back what it loses there, so it holds as much stone as a fine one.
      const full = 1.02 + 0.037 / detail ** 2
      const turn = new Quaternion
      return samples(steps * detail + 1, i => {
        const u = i / (steps * detail)
        // Shorter steps toward the tip, where a lock curls up.
        const t = 1 - (1 - u) ** 1.35
        const {point, tangent} = path.at(t)
        if (t === 0 || t === 1) {
          return [point]
        }
        const [r] = interpolate(girths, t * distance)
        axes.normal.applyQuaternion(turn.setFromUnitVectors(axes.tangent, tangent))
        axes.tangent.copy(tangent)
        const out = axes.normal.clone().applyAxisAngle(tangent, twist * sin(t * PI * 1.42) + t * twist)
        const side = out.clone().cross(tangent)
        return circle(3 * flutes * detail, a => {
          const hair = a * flutes / PI * 0.5
          const section = hair - floor(hair)
          const cleft = (1 - abs(section * 2 - 1) ** 2.4) ** 0.46
          const wave = cos(a * 2 + 5.3 * t + twist)
          const strand = 0.342 + 0.065 * wave + 0.024 * sin(a * 5 + t * 9)
          const spin = a - 0.548 / flutes * sin(a * flutes) + 0.066 * wave + 0.13 * sin(5.3 * t + a) + 0.21 * t
          const comb = this.strands(detail === 1, hair, a, t) * cleft
          const radius = r * (full - strand * (1 - cleft) - comb)
          return point.clone().addScaledVector(out, radius * flat * cos(spin)).addScaledVector(side, radius * sin(spin))
        })
      })
    }, samples(pieces - 1, i => Math.round((i + 1) * steps / pieces)), false, 103)
  }

  /** how deep the finer strands of a lock are cut */
  protected strands(_simple: boolean, _hair: number, _angle: number, _t: number) {
    return 0
  }
}
