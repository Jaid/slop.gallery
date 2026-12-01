import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {BufferGeometry} from 'three/webgpu'

import {Color, Float32BufferAttribute} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'

/** A complete piece for the triangle budget, in meters from the middle of its plate’s well. */
export type FoodPiece = {
  name: string
  parts: Array<FoodPart>
  /** the offset from the middle of the well */
  position?: Vec3
  turn?: number
}

/** Linear pigment and roughness. Packing the two together lets crust, leaves, syrup and cream share a draw. */
export type Finish = readonly [number, number, number, number]

/** One draw of a food piece. The studio finish is shared unless the part calls for another shader. */
type FoodPart = {
  geometry: BufferGeometry
  material?: 'noodles' | 'pearl' | 'shell'
}
export const tau = 2 * Math.PI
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
export const ring = (count: number, sample: (angle: number) => LatticePoint) => Array.from({length: count}, (_, i) => sample(tau * i / count))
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

const basil = finish(0x39_76_29, 0.38)
const vein = finish(0x94_B3_48, 0.45)
/** A folded leaf along +x, with a raised, pale midrib, curled margins and a swept tip. */
export function leaf(length: number, width: number, lift: number, detail: number) {
  return spindle(8 * detail, 8, (t, a) => {
    const belly = Math.sin(Math.PI * t) ** 0.85
    const across = Math.sin(a)
    const upper = Math.cos(a)
    const reach = width * belly * (1 + 0.055 * Math.cos(t * tau * 3))
    const rib = Math.max(0, upper) ** 9
    return point(length * t, lift * (1.45 * belly - 0.5 * t) + belly * (0.002 * upper + 0.004 * rib + 0.002 * across * Math.cos(t * 5)), -reach * across + 0.1 * width * t ** 2, mixFinish(basil, vein, 0.55 * rib + 0.16 * Math.max(0, Math.cos(t * tau * 3 - Math.abs(across) * 2))))
  })
}
