import type {ArcadeBay} from '#src/lib/gallery/GinkgoArcade.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {corridorArcade as hall} from '#src/lib/gallery/corridor.ts'

import {archSegments} from './archMolding.ts'

/** The soffit of two intersecting elliptical barrels. Each eighth of the bay is a cylindrical web narrowing to a point at a pier. Splitting on the diagonal keeps a sharp arris there and smooth normals everywhere else. */
export default function vaultWeb({center, halfLength}: ArcadeBay) {
  const position: Array<number> = []
  const normal: Array<number> = []
  const uv: Array<number> = []
  const indices: Array<number> = []
  const segments = archSegments / 2
  const rise = hall.crown - hall.spring
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const transverse of [false, true]) {
        const start = position.length / 3
        const reverse = transverse === (sx === sz)
        const triangle = (a: number, b: number, c: number) => {
          indices.push(start + a, start + (reverse ? c : b), start + (reverse ? b : c))
        }
        for (let i = 0; i <= segments; i++) {
          const angle = Math.PI / 2 * i / segments
          const u = Math.sin(angle)
          const v = Math.cos(angle)
          const run = transverse ? halfLength : hall.radius
          const length = Math.hypot(u * rise, v * run)
          // From the diagonal to the head of the arch. The last row is a single vertex.
          for (const edge of i === segments ? [0] : [0, 1]) {
            const other = edge ? 1 : u
            position.push(hall.x + sx * hall.radius * (transverse ? other : u), hall.spring + rise * v, center + sz * halfLength * (transverse ? u : other))
            normal.push(transverse ? 0 : -sx * u * rise / length, -v * run / length, transverse ? -sz * u * rise / length : 0)
            uv.push(angle / (Math.PI / 2), other)
          }
          if (i === segments) {
            continue
          }
          const a = i * 2
          triangle(a, a + 2, a + 1)
          if (i < segments - 1) {
            triangle(a + 1, a + 2, a + 3)
          }
        }
      }
    }
  }
  const mesh = new BufferGeometry
  mesh.setAttribute('position', new Float32BufferAttribute(position, 3))
  mesh.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  mesh.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  mesh.setIndex(indices)
  return mesh
}
