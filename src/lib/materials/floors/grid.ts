import type {Node} from 'three/webgpu'

import {float, hash, max, positionWorld, select, vec2} from 'three/tsl'

import {insideBy} from '../filters.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** World-space footprint, not the derivative of a discontinuous cell coordinate. */
export const floorFootprint = () => max(positionWorld.x.fwidth(), positionWorld.z.fwidth()).toVar('floorFootprint')

/** A stable random stream for integer cell coordinates in the vicinity of the gallery. */
export function cellRandom(cell: Vec2, stream: number) {
  return hash(cell.x.mul(1009).add(cell.y).add(2_000_003 + stream * 1_048_573))
}

/** Coverage of a joint centered on a shared edge, fading rather than aliasing when subpixel. */
export function floorJoint(edge: Float, footprint: Float, halfWidth: number) {
  return insideBy(edge.sub(halfWidth), footprint).mul(float(halfWidth * 2).div(footprint.max(0.00001)).min(1))
}

/** A square tile grid, mapped in meters to the world so neighboring meshes agree. */
export function squareGrid(size: number, origin: readonly [number, number], point = positionWorld.xz) {
  const p = point.sub(vec2(...origin)).div(size)
  const cell = p.floor().toVar('floorCell')
  const local = p.fract().sub(0.5).mul(size).toVar('floorLocal')
  const edge = float(size / 2).sub(max(local.x.abs(), local.y.abs())).toVar('floorEdge')
  return {
    cell,
    edge,
    local,
  }
}

/** Regular hexagons at `pitch` meters across the flats, one centered on the world origin. */
export function hexGrid(point: Vec2, pitch: number) {
  const p = point.div(pitch)
  const lattice = vec2(Math.sqrt(3), 1)
  const half = lattice.mul(0.5)
  // Two offset rectangular lattices form a triangular lattice; the closer center owns the point.
  const a = p.div(lattice).floor().add(0.5).mul(lattice)
  const b = p.sub(half).div(lattice).floor().add(0.5).mul(lattice).add(half)
  const da = p.sub(a)
  const db = p.sub(b)
  const first = da.dot(da).lessThan(db.dot(db))
  const local = select(first, da, db).toVar('hexLocal')
  const cell = select(first, a.div(half).round(), b.div(half).round()).toVar('hexCell')
  const q = local.abs()
  // The three bisectors of the six neighboring centers, not the perpendicular orientation.
  const edge = float(0.5).sub(q.y.max(q.x.mul(Math.sqrt(3) / 2).add(q.y.mul(0.5)))).mul(pitch).toVar('hexEdge')
  return {
    cell,
    edge,
    local,
  }
}

/** Four-to-one blocks laid at right angles, the same partition on either side of the world origin. */
export function herringboneGrid(point: Vec2, width: number) {
  const length = 4
  const p = point.div(width)
  const unit = p.floor()
  const diagonal = unit.x.add(unit.y).mod(2 * length)
  const horizontal = diagonal.lessThan(length)
  const start = select(horizontal, unit.sub(vec2(diagonal, 0)), unit.sub(vec2(0, diagonal.sub(length)))).toVar('parquetStart')
  const along = select(horizontal, p.x.sub(start.x), p.y.sub(start.y)).mul(width).toVar('parquetAlong')
  const across = select(horizontal, p.y.sub(start.y), p.x.sub(start.x)).mul(width).toVar('parquetAcross')
  const edge = along.min(float(length * width).sub(along)).min(across.min(float(width).sub(across))).toVar('parquetEdge')
  const id = start.mul(2).add(select(horizontal, vec2(0, 0), vec2(1, 0)))
  return {
    across,
    along,
    edge,
    horizontal,
    id,
  }
}
