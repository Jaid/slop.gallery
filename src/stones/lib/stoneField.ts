import type {Node} from 'three/webgpu'

import {max, mx_noise_float, positionGeometry} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from './cells.ts'

/** A pixel’s footprint in meters of the untransformed carving block. */
export const stoneFootprint = () => max(positionGeometry.x.fwidth(), max(positionGeometry.y.fwidth(), positionGeometry.z.fwidth())).toVar()

/** Signed Perlin grain that fades to its mean (zero) before it aliases. */
export function stoneGrain(p: Node<'vec3'>, footprint: Node<'float'>, size: number) {
  return mx_noise_float(p.div(size)).mul(visibleDetail(footprint, size)).toVar()
}

/** A jittered center and independent random traits in the containing cell, in lattice units. Callers keep each inclusion inside its cell, so no neighbor search is needed. */
export function inclusionCell(p: Node<'vec3'>, jitter: number, stream: number) {
  const cell = p.floor().toVar()
  const center = cellRandom(cell, stream).sub(0.5).mul(jitter).add(0.5)
  return {
    offset: p.sub(cell).sub(center).toVar(),
    traits: cellRandom(cell, stream + 1).toVar(),
  }
}
