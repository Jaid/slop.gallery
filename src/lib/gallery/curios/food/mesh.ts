import type {Vec3} from '../../types.ts'
import type {LatticePoint} from '../lattice.ts'
import type {BufferGeometry} from 'three/webgpu'

import {Color, Float32BufferAttribute} from 'three/webgpu'

import latticeGeometry from '../lattice.ts'

/** A row without a duplicate seam, for the indexed lattices of the shells, skins and crusts. */
export const ring = (count: number, at: (angle: number) => LatticePoint) => Array.from({length: count}, (_, i) => at(2 * Math.PI * i / count))

/** Vertex colors are linear; swatches in the recipes are sRGB. */
export const tint = (hex: number): Vec3 => {
  const {r, g, b} = new Color(hex)
  return [r, g, b]
}
export const coloredLattice = (rows: Array<Array<LatticePoint>>, start?: LatticePoint, end?: LatticePoint) => latticeGeometry(rows, {
  start,
  end,
  extra: {
    name: 'color',
    size: 3,
  },
})

export function painted(geometry: BufferGeometry, color: Vec3) {
  geometry.deleteAttribute('uv')
  const values = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let i = 0; i < values.length; i += 3) {
    values.set(color, i)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(values, 3))
  return geometry
}
