import type {Node} from 'three/webgpu'

import {hash, positionWorld, vec2} from 'three/tsl'

import {insideBy} from '../filters.ts'

export type FloorOrigin = readonly [x: number, z: number]
export const floorPoint = (origin: FloorOrigin) => positionWorld.xz.sub(vec2(...origin))
/** The pixel footprint in meters, measured before folding space into individual pieces. */
export const floorPixel = () => positionWorld.x.fwidth().max(positionWorld.z.fwidth()).max(0.00001)

/** Box-filter a strip even where its distance jumps (e.g. a screw present on only one side of a joint). */
export const strip = (distance: Node<'float'>, halfWidth: number, pixel: Node<'float'>) => insideBy(distance.sub(halfWidth), pixel).sub(insideBy(distance.add(halfWidth), pixel))

/** Rectangular cuts in meters, optionally laid in half bond. Local coordinates are centered on the piece. */
export function cutFloor(point: Node<'vec2'>, width: number, depth: number, stagger = false) {
  const size = vec2(width, depth)
  const grid = point.div(size)
  const at = stagger ? grid.add(vec2(grid.y.floor().mul(0.5).fract(), 0)) : grid
  const id = at.floor()
  const local = at.fract().sub(0.5).mul(size)
  const edges = size.mul(0.5).sub(local.abs())
  // Keep the Studio’s cell coordinates exact and positive for the integer hash.
  const key = id.x.add(id.y.mul(4099)).add(1_048_573)
  return {
    local,
    edge: edges.x.min(edges.y),
    roll: (stream: number) => hash(key.add(stream * 104_729)),
  }
}
