import type {OrnamentPoint} from '../lib/ornaments.ts'

import {CylinderGeometry} from 'three/webgpu'

import FacetedOrnament from '../lib/FacetedOrnament.ts'
import {ornament} from '../lib/frameGeometry.ts'

/** A branch along x, with tapered, crooked bark and its cut ends as a separate part for the end grain. */
export function branch(length: number, radius: number, seed: number, around: number, along: number, lift: (fromEnd: number) => number = () => 0) {
  const axis = (t: number): OrnamentPoint => {
    const x = (t - 0.5) * length
    const y = radius * (0.46 * Math.sin(Math.PI * 2 * t + seed) + 0.22 * Math.sin(10.3 * x + 1.2 * seed))
    const z = radius * (0.16 * Math.sin(7.7 * x + seed) + 0.1 * Math.cos(16 * x + seed)) + lift(Math.min(t, 1 - t) * length)
    return [x, y, z]
  }
  const surface = (t: number, angle: number): OrnamentPoint => {
    const [x, y, z] = axis(t)
    const taper = 1.1 - 0.32 * t + 0.13 * Math.sin(8.7 * x + seed) + 0.067 * Math.cos(19.2 * x - seed * 2)
    const ridges = 1 + 0.092 * Math.sin(angle * 3 + x * 2.5 + seed) + 0.058 * Math.cos(angle * 7 - x * 4.1 + seed)
    const bark = radius * taper * ridges
    // The ends are cut at a slant, with a little tear-out across the rim.
    const end = Math.max(0, 1 - Math.min(t, 1 - t) * length / 0.033)
    const cut = end * radius * (0.18 * Math.sin(angle + seed + t) + 0.065 * Math.cos(3 * angle + seed))
    return [x + cut, y - bark * Math.sin(angle), z + bark * 0.94 * Math.cos(angle)]
  }
  const geometry = new CylinderGeometry(radius, radius, length, around, along, true)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const tau = Math.PI * 2
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i)
    const u = uv.getX(i)
    position.setXYZ(i, ...surface(t, u === 1 ? 0 : u * tau))
    uv.setY(i, t * length + seed)
  }
  geometry.computeVertexNormals()
  // The cylinder’s duplicate vertices at u = 0 and u = 1 carry different UVs, not a split in the bark.
  const normal = geometry.getAttribute('normal')
  for (let start = 0; start < normal.count; start += around + 1) {
    const end = start + around
    const x = normal.getX(start) + normal.getX(end)
    const y = normal.getY(start) + normal.getY(end)
    const z = normal.getZ(start) + normal.getZ(end)
    const size = Math.hypot(x, y, z)
    normal.setXYZ(start, x / size, y / size, z / size)
    normal.setXYZ(end, x / size, y / size, z / size)
  }
  const ends = new FacetedOrnament
  for (const t of [0, 1]) {
    const [x, y, z] = axis(t)
    const sign = 2 * t - 1
    const rim = (column: number) => surface(t, (column + around) % around / around * tau)
    // The weathered sapwood has an irregular rim and a slightly recessed pith.
    const face = (point: OrnamentPoint, inset: number) => [x + (point[0] - x) * inset - sign * (1 - inset) * radius * 0.14, y + (point[1] - y) * inset, z + (point[2] - z) * inset, (point[1] - y) * inset + radius * 0.17, (point[2] - z) * inset + radius * 0.04] as const
    for (let i = 0; i < around; i++) {
      const a = rim(i)
      const b = rim(i + sign)
      const outerA = face(a, 1)
      const outerB = face(b, 1)
      const innerA = face(a, 0.78)
      const innerB = face(b, 0.78)
      ends.quad(outerA, outerB, innerB, innerA)
      ends.triangle(innerA, innerB, face(a, 0))
    }
  }
  return {
    axis,
    bark: ornament(geometry, {
      kind: 1,
      ownUv: true,
      cavity: 0,
    }),
    ends: ends.geometry({kind: 2}),
    surface,
  }
}
