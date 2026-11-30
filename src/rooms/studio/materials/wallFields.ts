import type {Node} from 'three/webgpu'

import {mix, modelPosition, mx_cell_noise_vec3, positionLocal, vec2} from 'three/tsl'

import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** Meters along and up a Studio wall, with a decorrelated noise origin for each wall. Take derivatives before wrapping a point into a cell. */
export function wallPlane() {
  const point = positionLocal.xy.toVar()
  const width = point.fwidth().toVar()
  const pixel = width.x.max(width.y).max(0.00001).toVar()
  return {
    point,
    pixel,
    seed: modelPosition.xz.mul(vec2(17.31, 9.73)).floor().toVar(),
  }
}

/** Coverage of a stripe, accounting for both edges so subpixel seams do not grow darker at a grazing angle. */
export const bandBy = (distance: Float, halfWidth: Float | number, pixel: Float) => insideBy(distance.sub(halfWidth), pixel).sub(insideBy(distance.add(halfWidth), pixel))

export const unit = (noise: Float) => noise.mul(0.5).add(0.5).clamp(0, 1)

/** A half-staggered bond in meters, returning the cell index and the point relative to its center. */
export function runningBond(point: Vec2, across: number, rise: number) {
  const y = point.y.div(rise)
  const row = y.floor().toVar()
  const x = point.x.div(across).add(row.mul(0.5).fract()).toVar()
  return {
    cell: vec2(x.floor(), row),
    local: vec2(x.fract().sub(0.5).mul(across), y.fract().sub(0.5).mul(rise)).toVar(),
  }
}

/** Irregular flecks in a jittered grid. Their largest radius is smaller than the unjittered margin, so one lookup covers each fleck. */
export function mineralFlecks(point: Vec2, pixel: Float, cellsPerMeter: number) {
  const grid = point.mul(cellsPerMeter).toVar()
  const random = mx_cell_noise_vec3(grid).toVar()
  const radius = random.z.mul(0.15).add(0.045)
  const local = grid.fract().sub(random.xy.mul(0.44).add(0.28))
  const distance = local.mul(vec2(1, 1.28)).length()
  const coverage = insideBy(distance.sub(radius).div(cellsPerMeter), pixel)
  const detail = visibleDetail(pixel, 0.4 / cellsPerMeter)
  // Far from the wall, blend to the average coverage of the specks rather than taking their color away.
  return {
    cover: mix(0.04, coverage, detail),
    relief: radius.sub(distance).max(0).div(radius).mul(detail),
  }
}
