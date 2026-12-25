import {degreesToRadians} from 'math'
import {Vector3} from 'three/webgpu'

const tau = 2 * Math.PI

/** A cross-section of a form: a closed loop of stations or a single pole where the form ends. Neighboring loops have matching stations, or one of them has several times as many. */
export type Section = Array<Vector3>

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const samples = <T>(count: number, sample: (index: number) => T) => Array.from({length: count}, (_, index) => sample(index))
/** the value at a step between two of a row, for a mesh that takes more steps than the row has */
export const between = (values: ReadonlyArray<number>, step: number) => {
  const low = Math.min(values.length - 2, Math.floor(step))
  return values[low] + (values[low + 1] - values[low]) * (step - low)
}
export const circle = <T>(count: number, sample: (angle: number, index: number) => T) => samples(count, index => sample(tau * index / count, index))
export const middle = (points: ReadonlyArray<Vector3>) => {
  const sum = new Vector3
  for (const point of points) {
    sum.add(point)
  }
  return sum.divideScalar(points.length)
}
/**
 * Rows of numbers on a smooth curve through the given ones, in `detail` steps from each to the next. No number overshoots its neighbors, so flat stretches stay flat and the farthest points stay the farthest. A turn by more degrees than `crease` stays a corner.
 *
 * An open curve starts and ends on the axis of its form, where whatever is 0 changes sides.
 */
export const curve = (rows: ReadonlyArray<ReadonlyArray<number>>, detail: number, {closed = false, crease = 67} = {}) => {
  const width = Math.max(...rows.map(row => row.length))
  const points = rows.map(row => samples(width, column => row[column] ?? 0))
  if (detail === 1) {
    return points
  }
  const {length} = points
  const mirrored = (pole: Array<number>, next: Array<number>) => next.map((value, column) => (pole[column] === 0 ? -value : value))
  const at = (index: number) => {
    if (closed) {
      return points[(index + length) % length]
    }
    if (index < 0) {
      return mirrored(points[0], points[1])
    }
    return index < length ? points[index] : mirrored(points[length - 1], points[length - 2])
  }
  const sharp = Math.cos(degreesToRadians(crease))
  const spans = samples(length + 1, index => {
    const from = at(index - 1)
    const step = at(index).map((value, column) => value - from[column])
    const size = Math.hypot(...step)
    return {
      size,
      slopes: step.map(value => value / size),
    }
  })
  /** the slopes with which the curve arrives at a point and leaves it, after Fritsch and Butland */
  const passing = samples(length, index => {
    const before = spans[index]
    const after = spans[index + 1]
    const turn = before.slopes.reduce((sum, slope, column) => sum + slope * after.slopes[column], 0)
    if (turn < sharp) {
      return [before.slopes, after.slopes]
    }
    const near = 2 * after.size + before.size
    const far = after.size + 2 * before.size
    const slopes = before.slopes.map((slope, column) => {
      const next = after.slopes[column]
      return slope * next > 0 ? (near + far) / (near / slope + far / next) : 0
    })
    return [slopes, slopes]
  })
  const result: Array<Array<number>> = []
  for (let index = 0; index < (closed ? length : length - 1); index++) {
    const from = points[index]
    const to = at(index + 1)
    const {size} = spans[index + 1]
    const [, leaving] = passing[index]
    const [arriving] = passing[(index + 1) % length]
    result.push(from, ...samples(detail - 1, k => {
      const t = (k + 1) / detail
      const u = 1 - t
      return from.map((value, column) => value * (1 + 2 * t) * u * u + to[column] * (3 - 2 * t) * t * t + size * t * u * (leaving[column] * u - arriving[column] * t))
    }))
  }
  return closed ? result : [...result, points[length - 1]]
}
/** the point at `t` on the cubic Bézier curve through these control points */
export const cubic = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) => {
  const s = 1 - t
  return a.clone().multiplyScalar(s ** 3).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t ** 3)
}
