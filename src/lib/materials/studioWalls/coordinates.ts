import type {Node} from 'three/webgpu'

import {max, normalWorldGeometry, positionWorld, select} from 'three/tsl'

/** World meters along and up an upright wall, or x and z on a ceiling. No mesh UVs or particular room dimensions are required. */
export function wallCoordinates() {
  const flat = normalWorldGeometry.y.abs().greaterThan(0.5)
  const u = select(flat, positionWorld.x, positionWorld.x.add(positionWorld.z))
  const v = select(flat, positionWorld.z, positionWorld.y)
  return {
    u,
    v,
    footprint: max(u.fwidth(), v.fwidth()).max(0.00001),
  }
}

/** MaterialX noise is centered on zero. */
export const unit = (value: Node<'float'>) => value.mul(0.5).add(0.5)
