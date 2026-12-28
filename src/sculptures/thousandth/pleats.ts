import type Carving from '../lib/Carving.ts'
import type {Vector3} from 'three/webgpu'

import {Plane} from 'three/webgpu'

import {samples} from '../lib/sections.ts'
import {thicken} from '../lib/shell.ts'

/** Divides flat panels, given by the numbers of their corners, into triangles. It may bend what is between the folds. */
export type Press = (corners: ReadonlyArray<Vector3>, panels: ReadonlyArray<ReadonlyArray<number>>) => {
  faces: Array<number>
  points: ReadonlyArray<Vector3>
}

/** where a crease starts and where it ends */
type Crease = readonly [start: Vector3, end: Vector3]

/** half as thick as the paper is, measured out of the plane of its fan */
const half = 0.01
/** Paper is flat between its folds, so two triangles to a panel are all it takes. */
const flat: Press = (points, panels) => ({
  faces: panels.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]),
  points,
})

/** Folds one sheet into a fan of straight creases, given by where they are in its plane. Every other one becomes a ridge, and `depth` is half the height of the folds where they end. */
export default function carvePleats(carving: Carving, creases: ReadonlyArray<Crease>, depth: number, press = flat) {
  const [[start, first], second] = creases
  const [, last] = creases.at(-1)!
  const out = first.clone().sub(last).cross(start.clone().sub(last)).normalize()
  const folds: Array<Crease> = []
  for (const [i, [from, to]] of creases.entries()) {
    const end = to.clone().addScaledVector(out, i % 2 ? depth : -depth)
    let height = -depth * start.distanceTo(second[0]) / first.distanceTo(second[1])
    if (i) {
      // A panel is only flat if both of its creases lie in one plane, which tells how high the next one starts.
      const panel = new Plane
      panel.setFromCoplanarPoints(...folds[i - 1], end)
      height = -panel.distanceToPoint(from) / panel.normal.dot(out)
    }
    folds.push([from.clone().addScaledVector(out, height), end])
  }
  const corners = folds.flat()
  const panels = samples(folds.length - 1, i => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2])
  const {faces, points} = press(corners, panels)
  const sheet = thicken(points, faces, () => out.clone().multiplyScalar(half))
  carving.part(sheet.points, sheet.indices, 30)
  for (const panel of panels) {
    const [a, b, c, d] = panel.map(corner => corners[corner])
    // how broad the shadow is that the panel casts on the plane of the fan
    const shadow = Math.abs(c.clone().sub(a).cross(d.clone().sub(b)).dot(out)) / 2
    carving.collider([1, -1].flatMap(side => [a, b, c, d].map(corner => corner.clone().addScaledVector(out, side * half))), 2 * half * shadow)
  }
}
