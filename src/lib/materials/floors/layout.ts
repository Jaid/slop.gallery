import type {Node} from 'three/webgpu'

import {float, positionWorld, vec2} from 'three/tsl'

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
export function tileAt(point: Node<'vec2'>, width: number, depth = width) {
  const size = vec2(width, depth)
  const uv = point.div(size)
  const local = uv.fract().sub(0.5).mul(size)
  const inset = size.mul(0.5).sub(local.abs())
  return {
    id: uv.floor(),
    local,
    edge: inset.x.min(inset.y),
  }
}

/** Coverage of a stripe of finite width, even where the distance resets across adjacent pieces and its own derivative would be misleading. */
export function stripe(distance: Node<'float'>, halfWidth: number, pixel: Node<'float'>) {
  return insideBy(distance.abs().sub(halfWidth), pixel).min(float(2 * halfWidth).div(pixel.max(0.00001)))
}
