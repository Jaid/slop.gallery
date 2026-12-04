import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {Vec3} from 'math'
import type {BufferGeometry} from 'three/webgpu'

import {Color, Float32BufferAttribute} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'

export const vertexColor = {
  name: 'color',
  size: 3,
} as const
export function linearColor(srgb: number): Vec3 {
  const {r, g, b} = new Color(srgb)
  return [r, g, b]
}
export const tintedPoint = (position: Vec3, color: Color): LatticePoint => ({
  position,
  values: color.toArray(),
})
export const coloredLattice = (rows: Array<Array<LatticePoint>>, start?: LatticePoint, end?: LatticePoint) => latticeGeometry(rows, {
  start,
  end,
  extra: vertexColor,
})

/** Paint a piece in linear RGB before placing or merging it. None of these finishes read the original UVs. */
export function paint(geometry: BufferGeometry, pigment: ((x: number, y: number, z: number, index: number) => Color) | number) {
  const positions = geometry.getAttribute('position')
  const colors = new Float32Array(positions.count * 3)
  if (typeof pigment === 'number') {
    const color = linearColor(pigment)
    for (let i = 0; i < colors.length; i += 3) {
      colors.set(color, i)
    }
  } else {
    for (let i = 0; i < positions.count; i++) {
      pigment(positions.getX(i), positions.getY(i), positions.getZ(i), i).toArray(colors, i * 3)
    }
  }
  geometry.deleteAttribute('uv')
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}
