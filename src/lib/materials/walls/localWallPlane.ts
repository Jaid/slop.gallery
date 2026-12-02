import type {Node} from 'three/webgpu'

import {hash, modelPosition, positionLocal, vec2} from 'three/tsl'

import {insideBy} from '#src/lib/materials/filters.ts'

type Float = Node<'float'>

/** Meters along and up a Studio wall, with a decorrelated noise origin for each wall. Take derivatives before wrapping a point into a cell. */
export function localWallPlane() {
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

/** A positive cell key that stays exact in f32, even with the finest grid (14 mm) on a 20 m wall. */
export function cellSeed(cell: Node<'vec2'>, salt: number) {
  return cell.x.add(1024).mul(2048).add(cell.y).add(1024 + salt)
}

/** A signed offset around zero, so fine variation can fade without a change in average tone. */
export function cellTone(seed: Node<'float'>, salt = 0) {
  return hash(seed.add(salt)).sub(0.5)
}
