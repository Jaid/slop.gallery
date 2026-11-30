import type {Node} from 'three/webgpu'

import {float, hash, max, positionLocal, vec2} from 'three/tsl'

/** Wall-local meters, with the origin at the middle of the wall at floor level. */
export function wallField() {
  const point = positionLocal.xy.toVar('wallPoint')
  const pixel = max(point.x.fwidth(), point.y.fwidth()).max(0.00001).toVar('wallPixel')
  return {
    pixel,
    point,
  }
}

/** A positive cell key that stays exact in f32, even with the finest grid (14 mm) on a 20 m wall. */
export function cellSeed(cell: Node<'vec2'>, salt: number) {
  return cell.x.add(1024).mul(2048).add(cell.y).add(1024 + salt)
}

/** A signed offset around zero, so fine variation can fade without a change in average tone. */
export function cellTone(seed: Node<'float'>, salt = 0) {
  return hash(seed.add(salt)).sub(0.5)
}

/** Approximate the pixel coverage of a narrow band, even when it’s less than a pixel wide. */
export function band(distance: Node<'float'>, halfWidth: number, pixel: Node<'float'>) {
  return float(halfWidth).sub(distance).div(pixel).add(0.5).clamp(0, 1).sub(float(-halfWidth).sub(distance).div(pixel).add(0.5).clamp(0, 1))
}

/** A running bond centered on the wall, with alternating columns or rows offset by half a unit. */
export function bond(point: Node<'vec2'>, width: number, height: number, stagger: 'columns' | 'rows') {
  const size = vec2(width, height)
  const grid = point.div(size).add(0.5)
  const offset = grid[stagger === 'columns' ? 'x' : 'y'].floor().mod(2).mul(0.5)
  const shifted = grid.add(stagger === 'columns' ? vec2(0, offset) : vec2(offset, 0)).toVar('wallBond')
  return {
    cell: shifted.floor(),
    local: shifted.fract().sub(0.5).mul(size).toVar('bondLocal'),
  }
}
