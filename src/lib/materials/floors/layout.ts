import type {Node} from 'three/webgpu'

import {float, hash, int, positionWorld, vec2} from 'three/tsl'

import {insideBy} from '../filters.ts'

export type FloorOrigin = readonly [x: number, z: number]

/** Lay out the finish in meters, independent of the slab’s size and UVs. Take derivatives before folding space into individual pieces. */
export function floorPlane(origin: FloorOrigin) {
  const point = positionWorld.xz.sub(vec2(...origin))
  const footprint = point.fwidth()
  return {
    point,
    pixel: footprint.x.max(footprint.y),
  }
}

/** A rectangular repeat, its coordinates in meters from the center and the distance inside its nearest edge. */
export function tileAt(point: Node<'vec2'>, width: number, depth = width, halfBond = false) {
  const size = vec2(width, depth)
  const grid = point.div(size)
  const uv = halfBond ? grid.add(vec2(grid.y.floor().mul(0.5).fract(), 0)) : grid
  const id = uv.floor()
  const local = uv.fract().sub(0.5).mul(size)
  const inset = size.mul(0.5).sub(local.abs())
  return {
    id,
    // Per-piece streams for the cuts in parquet, quarried stone and plate.
    roll: (stream: number) => hash(id.x.add(id.y.mul(4099)).add(1_048_573).add(stream * 104_729)),
    local,
    edge: inset.x.min(inset.y),
  }
}

/** Coverage of a stripe of finite width, even where the distance resets across adjacent pieces and its own derivative would be misleading. */
export function stripe(distance: Node<'float'>, halfWidth: number, pixel: Node<'float'>) {
  return insideBy(distance.abs().sub(halfWidth), pixel).min(float(2 * halfWidth).div(pixel.max(0.00001)))
}

/** Rotation-independent pixel width for the fine weave and glaze. */
export const isotropicFootprint = (point: Node<'vec2'>) => point.dFdx().length().add(point.dFdy().length())

/** Hash integer cell coordinates, including those on the negative side of the floor’s origin. */
export function floorRandom(cell: Node<'vec2'>, salt: number) {
  // Pack in integer space so even the fine weave keeps its low bits. The bias keeps Studio cell indices positive.
  return hash(int(cell.x).mul(8191).add(int(cell.y)).add(100_000_007 + salt).toUint())
}
