import type {Section} from '../lib/sections.ts'
import type {Point} from './places.ts'
import type {Vector3} from 'three/webgpu'

import {lerp, smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {between, circle, curve, samples} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {bell, climb, vector} from './places.ts'

const {abs, cos, max, sign, sin} = Math
/** from her vent up to the breast, around the bow of the neck and down to the base of the bill */
const spine: ReadonlyArray<Point> = [...climb.slice(3), [0, 2.82, 0.26], [-0.03, 3.12, 0.43], [-0.16, 3.4, 0.56], [-0.16, 3.7, 0.65], [0.05, 3.97, 0.67], [0.4, 3.97, 0.58], [0.48, 3.47, 0.49], [0.33, 3.21, 0.215]]
/** where her back faces at each of these points */
const back: ReadonlyArray<Point> = [[0.3, 0.5, -0.8], [0.3, 0.5, -0.8], [0.3, 0.5, -0.8], [0.3, 0.5, -0.8], [0.35, 0.4, -0.85], [0.35, 0.1, -0.9], [-0.5, 0.1, -0.8], [-0.9, 0.4, 0.1], [-0.2, 0.95, 0.25], [0.45, 0.88, 0.15], [0.6, 0.5, -0.5], [0.3, 0.65, -0.7]]
/** from the back of her skull to the base of the bill, in meters. All measures of the head are shares of it. */
const skull = 0.29

/** The length of the spine, in meters, that the places on her body are shares of, however long her neck is. */
export const standard = 3.27

/** the share of it where the skull would begin */
const standardNape = 0.915
/** half the breadth of the body and neck, how far their backs and their bellies are from the spine, by the share of the way up to the skull */
const trunk = [[0, 0.08, 0.08, 0.08], [0.05, 0.15, 0.125, 0.15], [0.13, 0.225, 0.175, 0.23], [0.22, 0.275, 0.205, 0.3], [0.31, 0.29, 0.212, 0.34], [0.39, 0.265, 0.2, 0.325], [0.46, 0.205, 0.172, 0.25], [0.53, 0.138, 0.132, 0.162], [0.61, 0.09, 0.093, 0.1], [0.7, 0.067, 0.068, 0.072], [0.8, 0.055, 0.055, 0.058], [0.9, 0.05, 0.049, 0.054], [0.96, 0.054, 0.05, 0.06]]
/** the same for the head, by the share of the way from the back of the skull to the bill. It starts out on the neck, or there would be an edge around the nape. */
const head = [[-0.6, 0.19, 0.172, 0.206], [0, 0.235, 0.215, 0.255], [0.14, 0.262, 0.29, 0.275], [0.29, 0.278, 0.355, 0.29], [0.43, 0.272, 0.385, 0.29], [0.57, 0.246, 0.375, 0.27], [0.71, 0.206, 0.328, 0.24], [0.86, 0.158, 0.26, 0.205], [1, 0.122, 0.2, 0.165]]
/** the rows of the body and the neck by their share of the way up to the skull, closest where the neck bends the most */
const rows = [0, 0.08, 0.18, 0.28, 0.38, 0.43, 0.48, 0.53, 0.59, 0.623, 0.656, 0.69, 0.722, 0.749, 0.771, 0.791, 0.81, 0.826, 0.841, 0.858, 0.884, 0.908, 0.935, 0.968]
const headRows = [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81, 0.9, 1, 1.09, 1.18, 1.3, 1.46, 1.68, 1.95, 2.2, 2.4, 2.49]
/** The upper half of the bill, in which the forehead goes on: how far beyond the skull, half the breadth, how high its ridge is and how low its edge. */
const upperBill = [[0, 0.122, 0.2, 0.165], [0.09, 0.114, 0.184, 0.09], [0.18, 0.106, 0.17, 0.022], [0.3, 0.095, 0.157, 0.006], [0.46, 0.084, 0.143, 0.004], [0.68, 0.069, 0.124, 0.002], [0.95, 0.053, 0.1, 0.002], [1.2, 0.039, 0.073, 0.003], [1.4, 0.024, 0.045, 0.008], [1.49, 0.013, 0.022, 0.011], [1.53, 0, 0, 0]]
/** the same for the lower half, which comes out from under the cheeks, with its edge above and its keel below */
const lowerBill = [[-0.3, 0, 0, 0], [-0.26, 0.07, 0.02, 0.12], [0, 0.112, 0.01, 0.166], [0.2, 0.094, 0, 0.142], [0.55, 0.072, 0, 0.114], [0.92, 0.054, 0, 0.096], [1.16, 0.037, 0, 0.06], [1.36, 0.022, 0, 0.034], [1.43, 0.011, 0, 0.016], [1.46, 0, 0, 0]]

/** The bird itself, without wings and plumage. It bends its neck back over its shoulder and lays its bill along the back of the child. */
export default class Crane extends CarvedSegment {
  readonly path = new Path(spine.map(vector), back.map(vector))

  /** the share of the spine where the skull begins */
  readonly nape = 1 - skull / this.path.length

  /** turns a share of the standard length into one of her spine */
  private readonly scale = standard / this.path.length

  override apply() {
    this.trunk()
    this.bill()
    for (const side of [-1, 1] as const) {
      this.eye(side)
    }
  }

  /** what the down adds to the skin of the body and the neck, by the ways along the spine from the tail and to the skull in meters and by the angle around it, nothing in realtime */
  protected down(_isSimple: boolean, _fromTail: number, _toSkull: number, _angle: number) {
    return 0
  }

  /** her spine at a place of the body, by its share of the standard length */
  frame(at: number) {
    return this.path.at(at * this.scale)
  }

  /** how many times as many rows as in realtime the body and the neck have */
  protected lengthwise(detail: number) {
    return detail
  }

  /** the direction out of the skin at a place of the body */
  off(at: number, angle: number) {
    return this.outward(at * this.scale, angle)
  }

  /** The skin at a place of the body, `lift` above it. */
  on(at: number, angle: number, lift = 0) {
    return this.skin(at * this.scale, angle, lift)
  }

  /** how the skin of the crown varies in height, evenly in realtime */
  protected warts(_isSimple: boolean, _along: number, _across: number) {
    return 1
  }

  /** the lower half of the bill */
  private bill() {
    const {normal, point, side, tangent} = this.path.at(1)
    const axis = tangent.clone().addScaledVector(normal, -0.018).normalize()
    const rise = normal.clone().addScaledVector(axis, -normal.dot(axis)).normalize()
    this.mesh.carving.loft(detail => curve(lowerBill, detail).map(([out, wide, edge, keel]) => circle(wide ? 12 * detail : 1, angle => {
      const [x, y] = [cos(angle), sin(angle)]
      const breadth = sign(x) * abs(x) ** 0.8 * wide
      const level = y > 0 ? y * edge : -(abs(y) ** 0.9) * keel
      return point.clone().addScaledVector(axis, out * skull).addScaledVector(side, breadth * skull).addScaledVector(rise, level * skull)
    })), [5])
  }

  /** the breastbone and the hollow in front of the shoulders */
  private breast(at: number, across: number, up: number) {
    const keel = 0.018 * bell(up + 1, 0.12) * bell(at - 0.3, 0.14)
    return keel - 0.012 * bell(abs(across) - 0.7, 0.25) * max(0, -up) * bell(at - 0.45, 0.05)
  }

  /** The bare cap on top of the skull stands out a little. */
  private crown(along: number, up: number) {
    return 0.014 * smoothstep(0.6, 0.72, up) * smoothstep(0.12, 0.3, along) * (1 - smoothstep(0.9, 0.98, along))
  }

  /** An eye closed in rest: two full lids that meet in a line, which hangs in a bow. */
  private eye(side: -1 | 1) {
    const {carving} = this.mesh
    const at = lerp(this.nape, 1, 0.64)
    const angle = side * 1.13
    const out = this.outward(at, angle)
    const {normal, tangent} = this.path.at(at)
    const ahead = tangent.clone().addScaledVector(out, -tangent.dot(out)).normalize()
    const up = normal.clone().addScaledVector(out, -normal.dot(out)).addScaledVector(ahead, -normal.dot(ahead)).normalize()
    const radius = 0.098 * skull
    const center = this.skin(at, angle).addScaledVector(out, -0.28 * radius)
    // half as broad and as high as a ring around the line is, and how far it stands out
    const lids = [[2.4, 1.8, -0.1], [2.05, 1.4, 0.32], [1.8, 1, 0.56], [1.6, 0.5, 0.68], [1.5, 0.15, 0.7], [1.43, 0.03, 0.52], [0, 0, 0.5]]
    carving.weave(curve(lids, carving.detail).map(([wide, high, depth]) => circle(wide ? 14 * carving.detail : 1, turn => {
      const x = wide * cos(turn)
      const line = -0.5 + 0.42 * (x / 1.5) ** 2 - 0.08 * x
      return center.clone().addScaledVector(ahead, x * radius).addScaledVector(up, (line + high * sin(turn) * (sin(turn) > 0 ? 1.25 : 0.8)) * radius).addScaledVector(out, (depth - 0.22 * (x / 2) ** 2) * radius)
    })), {
      crease: 60,
      lid: true,
    })
  }

  /** The brow, the cheeks and the hollow lores before the eye. */
  private face(isSimple: boolean, along: number, across: number, up: number) {
    const side = abs(across)
    const brow = 0.02 * bell(along - 0.58, 0.2) * bell(up - 0.68, 0.16)
    const lores = -0.018 * bell(along - 0.85, 0.12) * bell(up - 0.25, 0.3) * side
    const cheek = 0.022 * bell(along - 0.42, 0.24) * bell(up + 0.35, 0.3) * side
    const socket = -0.022 * bell(along - 0.62, 0.1) * bell(up - 0.46, 0.18)
    return smoothstep(0, 0.25, along) * (brow + lores + cheek + socket + this.crown(along, up) * this.warts(isSimple, along, across)) * skull * 1.4
  }

  /** the direction out of the skin */
  private outward(at: number, angle: number) {
    const along = this.skin(at + 0.006, angle).sub(this.skin(at - 0.006, angle))
    const around = this.skin(at, angle + 0.05).sub(this.skin(at, angle - 0.05))
    return along.cross(around).normalize()
  }

  /** The skin at a share of the spine and an angle from the midline of the back, toward her left if it is positive. Beyond the end of the spine, it goes on over the upper half of the bill. */
  private skin(at: number, angle: number, lift = 0, isSimple = true): Vector3 {
    const {normal, point, side, tangent} = this.path.at(at)
    const [across, up] = [sin(angle), cos(angle)]
    const along = (at - this.nape) / (1 - this.nape)
    if (along > 1) {
      const out = along - 1
      const [wide, above, below] = interpolate(upperBill, out)
      const horn = smoothstep(0, 0.3, out)
      // a long slit of a nostril in a groove that runs out toward the tip
      const slit = 0.024 * bell(out - 0.44, 0.13) * bell(up - 0.42, 0.24) + 0.009 * horn * bell(out - 0.75, 0.32) * bell(up - 0.4, 0.22)
      const x = sign(across) * abs(across) ** lerp(1, 0.82, horn) * wide * (1 - 0.14 * horn * max(0, up)) - sign(across) * slit
      const y = up > 0 ? up ** lerp(1, 0.9, horn) * above : up * below
      return point.clone().addScaledVector(tangent, out * skull).addScaledVector(side, x * skull).addScaledVector(normal, y * skull)
    }
    // The neck widens into the back of the skull.
    const body = along < 0 ? interpolate(trunk, at / this.scale / standardNape) : []
    const [wide, above, below] = interpolate(head, along).map((value, k) => (along < 0 ? lerp(body[k], value * skull, smoothstep(-0.6, 0, along)) : value * skull))
    const relief = along > 0 ? this.face(isSimple, along, across, up) * (1 - smoothstep(0.85, 1, along)) : this.breast(at / this.scale / standardNape, across, up) + this.down(isSimple, at * this.path.length, (this.nape - at) * this.path.length, angle)
    const x = across * (wide + lift + relief)
    const y = up * ((up > 0 ? above : below) + lift + relief)
    return point.clone().addScaledVector(side, x).addScaledVector(normal, y)
  }

  private trunk() {
    const {nape} = this
    const steps = [...rows.map(share => share * nape), ...headRows.map(share => lerp(nape, 1, share))]
    const stations = 20
    this.mesh.carving.loft(detail => {
      const lengthwise = this.lengthwise(detail)
      const count = (steps.length - 1) * lengthwise
      const ring = (at: number): Section => circle(stations * detail, angle => this.skin(at, angle, 0, detail === 1))
      const {point, tangent} = this.path.at(1)
      return [[this.path.at(0).point], ...samples(count + 1, i => ring(between(steps, i / lengthwise))), [point.clone().addScaledVector(tangent, 1.53 * skull)]]
    }, [3, 5, 8, 10, 12, 15, 18, 21, 24, 27, 31, 36, 41], false, 80)
  }
}
