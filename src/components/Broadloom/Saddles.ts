import type {Threshold} from './parts.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

/** the section of a strip from the carpet to the stone, in millimeters */
const profile = [[-32, 0], [-27, 2], [-22, 2], [-20, 1], [-18, 2], [18, 2], [20, 1], [22, 2], [27, 2], [32, 0]] as const
/** how far either end of a strip runs into its jamb */
const inset = 0.03

/** The brass strips that hold the carpet down on its thresholds, where it meets the stone. */
export default class Saddles extends BufferGeometry {
  constructor(thresholds: ReadonlyArray<Threshold>) {
    super()
    const positions: Array<number> = []
    const normals: Array<number> = []
    const uvs: Array<number> = []
    const indices: Array<number> = []
    for (const {middle: [cx, floorY, cz], width} of thresholds) {
      const reach = width / 2 + inset
      for (let i = 1; i < profile.length; i++) {
        const [[a, b], [c, d]] = [profile[i - 1], profile[i]]
        const length = Math.hypot(d - b, c - a)
        const start = positions.length / 3
        for (const [along, lift] of [profile[i - 1], profile[i]]) {
          for (const side of [-reach, reach]) {
            positions.push(cx + side, floorY + lift / 1000, cz - along / 1000)
            normals.push(0, (c - a) / length, (d - b) / length)
            uvs.push(along / 1000, side)
          }
        }
        indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.setAttribute('normal', new Float32BufferAttribute(normals, 3))
    this.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    this.setIndex(indices)
  }
}
