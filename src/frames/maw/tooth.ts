import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {ornament} from '../lib/frameGeometry.ts'

/** The crowns share a lean out of the gum; the enamel shader measures the way to their tips from the same shapes. */
export const toothLean = 0.9
export const crowns = {
  incisor: {
    width: 0.021,
    length: 0.028,
    hook: 0.07,
  },
  fang: {
    width: 0.019,
    length: 0.04,
    hook: 0.21,
  },
} as const
const sides = 8
const rings = 3
/** An open root in the gum, two strips between rings and a fan over the biting edge. */
export const crownTriangles = sides * (2 * rings - 1)

/** A rounded enamel crown. The incisor spreads into a broad blade with a scalloped cutting edge; the canine narrows and hooks back from its shoulder. Both have a full lip face and a shallower tongue face. */
export function tooth(shape: keyof typeof crowns, widthScale: number, kind: number, detail: number) {
  const {width, length, hook} = crowns[shape]
  const fang = shape === 'fang'
  const around = sides * detail
  const bands = 1 + (rings - 1) * detail
  const position: Array<number> = []
  const index: Array<number> = []
  for (let row = 0; row < bands; row++) {
    const u = 0.8 * row / (bands - 1)
    // More samples near the cutting edge than down in the neck.
    const t = 1 - (1 - u) ** 1.8
    const shoulder = 0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.8) / 2)
    const breadth = width / 2 * shoulder * (1 - t ** (fang ? 1.25 : 4)) ** (fang ? 0.8 : 0.32)
    const thickness = width * 0.34 * shoulder * (1 - t ** 1.6) ** 0.7
    for (let side = 0; side < around; side++) {
      const a = side * 2 * Math.PI / around
      const x = Math.cos(a)
      const z = Math.sin(a)
      const scallop = fang ? 0 : (1 - Math.cos(x * Math.PI * 3)) * t ** 4 * 0.018
      position.push(x * breadth * widthScale, -(t * 1.26 - 0.26 - scallop) * length, -hook * length * t ** 2 + z * thickness * (z > 0 ? 1 : 0.75))
      const i = row * around + side
      const next = row * around + (side + 1) % around
      if (row === bands - 1) {
        index.push(i, next, bands * around)
      } else {
        index.push(i, next, next + around, i, next + around, i + around)
      }
    }
  }
  position.push(0, -length, -hook * length)
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  geometry.rotateX(-toothLean)
  // Project after leaning. The gnashing shader subtracts these coordinates to recover the tooth’s fixed root.
  return ornament(geometry, {kind})
}
