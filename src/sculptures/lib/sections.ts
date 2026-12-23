import {Vector3} from 'three/webgpu'

const tau = 2 * Math.PI

/** A cross-section of a form: a closed loop of stations or a single pole where the form ends. Neighboring loops have matching stations. */
export type Section = Array<Vector3>

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const samples = <T>(count: number, sample: (index: number) => T) => Array.from({length: count}, (_, index) => sample(index))
export const circle = <T>(count: number, sample: (angle: number, index: number) => T) => samples(count, index => sample(tau * index / count, index))
export const middle = (points: ReadonlyArray<Vector3>) => {
  const sum = new Vector3
  for (const point of points) {
    sum.add(point)
  }
  return sum.divideScalar(points.length)
}
/** the point at `t` on the cubic Bézier curve through these control points */
export const cubic = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) => {
  const s = 1 - t
  return a.clone().multiplyScalar(s ** 3).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t ** 3)
}
