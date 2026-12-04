import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {BufferGeometry} from 'three/webgpu'

import {Color, Float32BufferAttribute} from 'three/webgpu'

import latticeGeometry, {ring} from '#src/lib/gallery/curios/lattice.ts'

/** Linear pigment and roughness. Packing the two together lets crust, leaves, syrup and cream share a draw. */
export type Finish = readonly [number, number, number, number]

export function finish(srgb: number, roughness: number): Finish {
  const {r, g, b} = new Color(srgb)
  return [r, g, b, roughness]
}
export function mixFinish(a: Finish, b: Finish, t: number): Finish {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2]), a[3] + t * (b[3] - a[3])]
}
export const point = (x: number, y: number, z: number, values: Finish): LatticePoint => ({
  position: [x, y, z],
  values,
})
export const skin = (rows: Array<Array<LatticePoint>>, start?: LatticePoint, end?: LatticePoint) => latticeGeometry(rows, {
  start,
  end,
  extra: {
    name: 'foodFinish',
    size: 4,
  },
})

/** A closed skin with point ends at t = 0 and 1, without collapsed quads at either pole. */
export function spindle(steps: number, around: number, sample: (t: number, angle: number) => LatticePoint) {
  return skin(Array.from({length: steps - 1}, (_, i) => ring(around, a => sample((i + 1) / steps, a))), sample(0, 0), sample(1, 0))
}

/** A primitive joining a colored skin, without UVs or other attributes the food doesn’t read. */
export function coat(geometry: BufferGeometry, pigment: Finish) {
  geometry.deleteAttribute('uv')
  const count = geometry.getAttribute('position').count
  const data = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    data.set(pigment, i * 4)
  }
  geometry.setAttribute('foodFinish', new Float32BufferAttribute(data, 4))
  return geometry
}
