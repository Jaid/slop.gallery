import type {Vec3} from '#src/lib/gallery/types.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {antechamberStairs} from '#src/lib/gallery/antechamber.ts'
import {hallwayDoor, hallwayOrigin} from '#src/lib/gallery/hallway.ts'

/** the section of a strip from the carpet to the stone, in millimeters */
const profile = [[-32, 0], [-27, 2], [-22, 2], [-20, 1], [-18, 2], [18, 2], [20, 1], [22, 2], [27, 2], [32, 0]] as const
/** Their ends run into the jambs. */
const width = hallwayDoor.width + 0.06
const [x, y, z] = hallwayOrigin
/** the middles of the arches out of the Hallway, which all face south: onto the balcony at either end and down into the solar hall */
export const arches: ReadonlyArray<Vec3> = [hallwayOrigin, [-x, y, z], antechamberStairs.start]

/** The brass strips that hold the carpet down in the arches, where it meets the stone. */
export default class Saddles extends BufferGeometry {
  constructor() {
    super()
    const positions: Array<number> = []
    const normals: Array<number> = []
    const uvs: Array<number> = []
    const indices: Array<number> = []
    for (const [cx, floorY, cz] of arches) {
      for (let i = 1; i < profile.length; i++) {
        const [[a, b], [c, d]] = [profile[i - 1], profile[i]]
        const length = Math.hypot(d - b, c - a)
        const start = positions.length / 3
        for (const [along, lift] of [profile[i - 1], profile[i]]) {
          for (const side of [-width / 2, width / 2]) {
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
