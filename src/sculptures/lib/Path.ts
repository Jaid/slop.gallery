import {clamp, lerp} from 'math'
import {Vector3} from 'three/webgpu'

export type Frame = {
  /** perpendicular to the tangent, as close to the guide as it gets */
  normal: Vector3
  point: Vector3
  /** normal × tangent */
  side: Vector3
  tangent: Vector3
}

const resolution = 512
/** the weights of four neighboring controls of a uniform cubic B-spline and those of its derivative */
const weigh = (t: number) => {
  const u = 1 - t
  return [
    [u ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (3 * u ** 3 - 6 * u ** 2 + 4) / 6, t ** 3 / 6],
    [-(u ** 2) / 2, (3 * t ** 2 - 4 * t) / 2, (4 * u - 3 * u ** 2) / 2, t ** 2 / 2],
  ]
}
const blend = (controls: ReadonlyArray<Vector3>, at: number, order: 0 | 1) => {
  const last = controls.length - 1
  const span = clamp(Math.floor(at), 0, last - 1)
  const control = (i: number) => {
    if (i < 0) {
      return controls[0].clone().multiplyScalar(2).sub(controls[1])
    }
    return i > last ? controls[last].clone().multiplyScalar(2).sub(controls[last - 1]) : controls[i]
  }
  const sum = new Vector3
  for (const [k, weight] of weigh(at - span)[order].entries()) {
    sum.addScaledVector(control(span + k - 1), weight)
  }
  return sum
}

/** A line that bends without a kink in its curvature. It starts and ends at its outer controls and is drawn toward the others. Guides, one to a control, tell which way its normal faces. */
export default class Path {
  /** the line that passes through all of these points, instead of only being drawn toward them */
  static through(points: ReadonlyArray<Vector3>, guides: ReadonlyArray<Vector3>) {
    // Every point is the weighted sum of three neighboring controls, which makes a system that is solved in one sweep forth and one back.
    const controls = points.map(point => point.clone())
    const last = points.length - 1
    const shares = [0]
    for (let i = 1; i < last; i++) {
      shares.push(1 / (4 - shares[i - 1]))
      controls[i].multiplyScalar(6).sub(controls[i - 1]).multiplyScalar(shares[i])
    }
    for (let i = last - 1; i > 0; i--) {
      controls[i].addScaledVector(controls[i + 1], -shares[i])
    }
    return new Path(controls, guides)
  }
  readonly length: number
  private readonly distances: Array<number> = [0]

  constructor(private readonly controls: ReadonlyArray<Vector3>, private readonly guides: ReadonlyArray<Vector3>) {
    let from = controls[0]
    for (let i = 1; i <= resolution; i++) {
      const to = blend(controls, i / resolution * (controls.length - 1), 0)
      this.distances.push(this.distances[i - 1] + to.distanceTo(from))
      from = to
    }
    this.length = this.distances[resolution]
  }

  /** the line at a share of its length */
  at(share: number): Frame {
    const target = clamp(share, 0, 1) * this.length
    let low = 0
    let high = this.distances.length - 1
    while (high - low > 1) {
      const mid = low + high >> 1
      if (this.distances[mid] > target) {
        high = mid
      } else {
        low = mid
      }
    }
    const between = (target - this.distances[low]) / (this.distances[high] - this.distances[low])
    const at = (low + between) / resolution * (this.controls.length - 1)
    const tangent = blend(this.controls, at, 1).normalize()
    const normal = blend(this.guides, at, 0)
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize()
    return {
      normal,
      point: blend(this.controls, at, 0),
      side: normal.clone().cross(tangent),
      tangent,
    }
  }

  /** the share of its length at which it comes by one of its controls */
  passing(control: number) {
    const at = control / (this.controls.length - 1) * resolution
    const step = Math.floor(at)
    return lerp(this.distances[step], this.distances[Math.min(step + 1, resolution)], at - step) / this.length
  }
}
