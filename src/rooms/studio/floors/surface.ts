import type {Node} from 'three/webgpu'

import {hash, int, positionWorld, vec2} from 'three/tsl'

import {insideBy} from '#src/lib/materials/filters.ts'

/** Coordinates and a conservative pixel footprint, both in meters, independent of rotation and tile boundaries. */
export function floorCoordinates(origin: readonly [x: number, z: number]) {
  const point = positionWorld.xz.sub(vec2(...origin)).toVar('floorPoint')
  const footprint = point.dFdx().length().add(point.dFdy().length()).toVar('floorFootprint')
  return {
    point,
    footprint,
  }
}

/** Pixel-filtered band centered at distance zero, without differentiating a folded or discontinuous distance field. */
export function floorBand(distance: Node<'float'>, halfWidth: number, footprint: Node<'float'>) {
  return insideBy(distance.sub(halfWidth), footprint).sub(insideBy(distance.add(halfWidth), footprint))
}

/** Hash integer cell coordinates, including those on the negative side of the floor’s origin. */
export function floorRandom(cell: Node<'vec2'>, salt: number) {
  // Pack in integer space so even the fine weave keeps its low bits. The bias keeps Studio cell indices positive.
  return hash(int(cell.x).mul(8191).add(int(cell.y)).add(100_000_007 + salt).toUint())
}
