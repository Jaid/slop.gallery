import type {Node} from 'three/webgpu'

import {max, positionGeometry} from 'three/tsl'

import {cellRandom} from './cells.ts'

/** A pixel’s footprint in meters in the block, independent of which face was cut. */
export const stoneFootprint = () => max(positionGeometry.x.fwidth(), max(positionGeometry.y.fwidth(), positionGeometry.z.fwidth()))

/** One inclusion per cell. Its center stays at least (1 − wander) / 2 cells from every face, so anything within that radius needs no neighbor search. */
export function inclusion(lattice: Node<'vec3'>, wander: number) {
  const cell = lattice.floor()
  const center = cellRandom(cell).sub(0.5).mul(wander).add(0.5)
  return {
    cell,
    offset: lattice.fract().sub(center),
    random: cellRandom(cell, 1),
  }
}
