import type {Point} from './Portrait.ts'
import type {Vector3} from 'three/webgpu'

import {lerp, smoothstep} from 'math'

import {between, circle, curve, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import Portrait from './Portrait.ts'

const {abs, cos, max, PI, sign, sin} = Math

/** Angle around the rose, length in radii, lift toward the viewer and roll. */
type Leaf = [number, number, number, number]
type Rose = {
  center: Point
  facing: Point
  leaves: Array<Leaf>
  onDress?: boolean
  radius: number
  spin: number
  stud?: boolean
}

// The habit of a petal as it opens: distance from the eye, slope of the lip away from the stem, height and how much of a turn it wraps through.
const opening = [
  [0, 0.084, -0.021, 0.44, 2.163],
  [0.172, 0.202, 0.012, 0.536, 1.757],
  [0.42, 0.373, 0.047, 0.504, 1.275],
  [0.642, 0.576, 0.127, 0.41, 1.161],
  [0.804, 0.773, 0.169, 0.321, 1.017],
  [1, 1.021, 0.282, 0.08, 0.933],
]

export default class Garden extends Portrait {
  override apply() {
    // The parting and opposite temple. The petals rest on the hair, only the calyx is rooted in it, and the leaves hang down along the locks.
    this.bloom({center: [-0.505, 0.954, 1.097], facing: [-0.307, 0.205, 0.93], radius: 0.398, spin: 0.43, leaves: [
      [36, 1.68, -0.6, -0.63],
      [13, 1.398, -0.27, 0.35],
      [124, 1.625, -0.55, 0.36],
      [164, 1.504, -0.53, -0.35],
      [207, 1.324, -0.48, -0.34],
    ]})
    this.bloom({center: [0.981, 0.58, 0.807], facing: [0.636, 0, 0.771], radius: 0.328, spin: 5.94, leaves: [
      [-28, 1.6, -0.56, 0.26],
      [15, 1.371, -0.49, -0.56],
      [115, 1.629, -0.3, 0.49],
      [143, 1.484, -0.08, -0.47],
      [252, 1.418, -0.41, 0.31],
    ]})
    // One last flower grows out of the eye of winter and hangs over the rim of its socket. It is turned so that no petal touches the bone.
    this.bloom({
      center: [0.46, -0.085, -1.166],
      facing: [0.42, -0.12, -1],
      radius: 0.36,
      spin: 0.99,
      leaves: [],
      stud: true,
    })
    // The places on the shoulders where the briars take root.
    this.bloom({center: [0.883, 1.123, 0.722], facing: [0.468, 0.245, 0.91], radius: 0.427, spin: 1.54, onDress: true, leaves: [
      [-16, 1.501, 0.261, -0.217],
      [23, 1.418, -0.127, 0.492],
      [124, 1.232, 0.186, -0.656],
      [178, 1.727, 0.482, 0.481],
      [212, 1.438, 0.295, -0.777],
    ]})
    this.bloom({center: [-1.059, 1.894, -0.698], facing: [-0.691, 0.179, -0.832], radius: 0.393, spin: 3.124, onDress: true, leaves: [
      [111, 1.666, -0.117, 0.37],
      [152, 1.371, -0.19, -0.482],
      [14, 1.574, 0.204, 0.39],
      [262, 1.72, 0.056, -0.123],
      [299, 1.444, 0.205, 0.671],
    ]})
  }

  /** A wild double rose. The petals are little closed shells, rolled back at the edge, with one corner tucked into the whorl. The bud and every successive whorl open about the same axis. */
  bloom({center, facing, spin, radius, leaves, onDress, stud}: Rose) {
    const {carving} = this.mesh
    const root = onDress ? v(...center) : (stud ? this.winter(...center) : this.at(...center))
    const axis = v(...facing).normalize()
    if (stud) {
      axis.applyEuler(this.hinge)
    }
    if (!onDress) {
      axis.applyEuler(this.pose)
    }
    const right = v(0, 1, 0).cross(axis).normalize()
    const up = axis.clone().cross(right)
    const radial = (a: number) => right.clone().multiplyScalar(cos(a)).addScaledVector(up, sin(a))
    const spot = (out: Vector3, r: number, h: number) => root.clone().addScaledVector(out, radius * r).addScaledVector(axis, radius * h)
    const petals = 17
    const petal = (k: number) => {
      const t = k / (petals - 1)
      const turn = spin + k * 2.399963
      const [reach, lip, rise, arc] = interpolate(opening, t)
      const width = reach * (1 + 0.046 * sin(7 * turn))
      const top = rise + 0.053 * sin(turn * 5 + 0.31)
      const thick = 0.026 + 0.027 * t
      const curl = 0.214 - t * 0.053
      // The underside grows from the hip. The outer petals first bulge out, then gather and turn back on themselves. Within the calyx, the inside leads straight back to the hip.
      const profile = [
        [0.234 * width, -0.438],
        [width - lip + 0.027, -0.201],
        [width - lip, top - 0.086 - 0.144 * t],
        [width, top - 0.027],
        [width - 0.02, top],
        [width - lip - thick, top - 0.137 * t - 0.078],
        [max(0.026, width - lip - 0.115), Math.min(-0.071, top - 0.29)],
      ]
      const steps = t < 0.3 ? 5 : (t < 0.719 ? 6 : 8)
      carving.loft(detail => {
        const cross = curve(profile, detail, {
          closed: true,
          crease: 97,
        })
        return samples(steps * detail + 1, i => {
          const along = 2 * i / (steps * detail) - 1
          // Over its last step, the petal rounds off into its corner, with its sections closer and closer to each other.
          const bend = PI / 2 * max(0, 1 - steps / 2 * (1 - abs(along)))
          const u = bend ? sign(along) * (1 - 2 / steps * (1 - sin(bend))) : along
          const a = turn + u * arc
          const stretch = 0.999 - 0.155 * u ** 2
          const end = abs(u) ** 2.5
          const axisR = width - lip * 0.68
          const roll = 0.043 * sin(5.8 * u + k) + 0.051 * sin(u * 3.5 + 0.712 * turn)
          const out = radial(a)
          const lower = Math.min(0.653 * (top + 0.438), (0.393 - 0.078 * t) * end + 0.069 * u + roll)
          const corner = [0.617 * width + 0.12 * u * t, -0.232]
          if (i === 0 || i === steps * detail) {
            return [spot(out, corner[0], corner[1])]
          }
          return cross.map(([r, h]) => {
            const height = (h + 0.438) / (top + 0.438)
            const edge = smoothstep(top - 0.16, top, h)
            const pucker = 0.014 * t * sin(u * 9 + k) * edge
            const distance = r * stretch + (axisR * curl * u + pucker) * height
            const lift = h - lower * height + 0.076 * u * (r - width)
            return spot(out, lerp(corner[0], distance, cos(bend)), lerp(corner[1], lift, cos(bend)))
          })
        })
      }, [Math.floor(steps / 2)], false, 71)
    }
    // A stud has a stem that is cut off within the bone. If it ran into a point, it would be shaded as if it turned away.
    const stem = stud ? [[-2.6, 0], [-2.6, 0.12]] : [[-0.868, 0]]
    const calyx = [...stem, [-0.507, 0.314], [-0.167, 0.566], [0.09, 0.12], [0.32, 0]]
    carving.loft(detail => curve(calyx, detail).map(([z, r]) => circle(r ? 9 * detail : 1, a => spot(radial(a), r, z))), [stem.length])
    // The tight whorl is one solid to an orb. Split the wider, cupped outer petals so they won’t fill the air between their lips.
    carving.unite(() => {
      for (let k = 0; k < 10; k++) {
        petal(k)
      }
    })
    for (let k = 10; k < petals; k++) {
      petal(k)
    }
    for (const [j, [angle, length, lift, roll]] of leaves.entries()) {
      const a = angle * PI / 180
      const out = radial(a)
      const side = radial(a + PI / 2)
      // A folded blade. The midrib projects on both sides. A gentle counterturn opens the point to the light.
      const shape = [[-1, 0], [-0.61, 0.184], [-0.14, -0.061], [0, 0.017], [0.14, -0.061], [0.61, 0.184], [1, 0], [0, -0.343]]
      carving.loft(detail => {
        const blade = curve(shape, detail, {
          closed: true,
          crease: 72,
        })
        const spans = [0, 0.28, 0.57, 0.8, 1]
        const steps = this.leafSteps(detail)
        return samples(4 * steps + 1, i => {
          const t = between(spans, i / steps)
          const w = 0.328 * sin(PI * t) ** 0.831 * (1.42 - 0.776 * t)
          const h = -0.518 * (1 - t) + lift * t + 0.199 * sin(PI * t)
          const spine = spot(out, 0.125 + (length - 0.125) * t, h).addScaledVector(side, 0.146 * radius * sin(PI * t) * cos(4 * j))
          if (t === 0 || t === 1) {
            return [spine]
          }
          const breadth = side.clone().applyAxisAngle(out, roll * (2 * t - 0.682))
          const face = out.clone().cross(breadth)
          return blade.map(([across, over]) => {
            const [x, y] = this.leaf(detail === 1, t, across, over)
            return spine.clone().addScaledVector(breadth, radius * w * x).addScaledVector(face, radius * w * y)
          })
        })
      })
    }
  }

  protected leaf(_simple: boolean, _t: number, x: number, y: number): [number, number] {
    return [x, y]
  }

  protected leafSteps(detail: number) {
    return detail
  }
}
