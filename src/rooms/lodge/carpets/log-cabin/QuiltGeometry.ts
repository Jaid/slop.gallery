import type {Strip} from './blocks.ts'

import {BufferAttribute, BufferGeometry, Color, Float32BufferAttribute} from 'three/webgpu'

import {carpetSize, weaves} from './blocks.ts'

/** heights over the boards, in meters */
const crown = 0.0125
const seam = 0.0065
const ground = 0.0005
/** how far from a seam a strip has risen most of the way */
const shoulder = 0.01

/**
 * Padded strips of wool in one surface, each rounded like a log between its seams, the outer ones turned down to the boards.
 *
 * `uv` tells how far a point lies along its strip and across it, in meters from its middle, and `reach` how far the strip goes both ways. `dye` holds the strip’s color and how much light reaches the point, `accent` the color of the yarn mixed in and which of the weaves it is.
 */
export default class QuiltGeometry extends BufferGeometry {
  constructor(strips: ReadonlyArray<Strip>) {
    super()
    const positions: Array<number> = []
    const uv: Array<number> = []
    const reach: Array<number> = []
    const dyes: Array<number> = []
    const accents: Array<number> = []
    const triangles: Array<number> = []
    const [halfWidth, halfDepth] = [carpetSize[0] / 2, carpetSize[1] / 2]
    for (const {accent, dye, lengthwise, position: [x, z], size, weave} of strips) {
      const [length, breadth] = lengthwise ? size : [size[1], size[0]]
      const first = positions.length / 3
      const along = [0, shoulder, length - shoulder, length].map(at => at - length / 2)
      const across = [0, shoulder, breadth / 2, breadth - shoulder, breadth].map(at => at - breadth / 2)
      const [red, green, blue] = new Color(dye).toArray()
      const [accentRed, accentGreen, accentBlue] = new Color(accent).toArray()
      for (const [row, v] of across.entries()) {
        for (const [column, u] of along.entries()) {
          // Turned rather than swapped, so every strip faces up.
          const [px, pz] = lengthwise ? [x + u, z + v] : [x + v, z - u]
          const isSeam = row === 0 || row === across.length - 1 || column === 0 || column === along.length - 1
          const isRim = halfWidth - Math.abs(px) < 1e-6 || halfDepth - Math.abs(pz) < 1e-6
          const face = row === 2 ? crown : crown - 0.0012
          const inside = isSeam ? seam : face
          const height = isRim ? ground : inside
          positions.push(px, height, pz)
          uv.push(u, v)
          reach.push(length / 2, breadth / 2)
          dyes.push(red, green, blue, isRim ? 0.35 : (isSeam ? 0.55 : 1))
          accents.push(accentRed, accentGreen, accentBlue, weaves.indexOf(weave))
          if (!row || !column) {
            continue
          }
          const last = first + row * along.length + column
          const [a, b, c] = [last - along.length - 1, last - 1, last - along.length]
          const isFalling = column === 1 !== (row === 1 || row === 2)
          triangles.push(...isFalling ? [a, b, c, b, last, c] : [a, b, last, a, last, c])
        }
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    this.setAttribute('reach', new Float32BufferAttribute(reach, 2))
    this.setAttribute('dye', new Float32BufferAttribute(dyes, 4))
    this.setAttribute('accent', new Float32BufferAttribute(accents, 4))
    this.setIndex(new BufferAttribute(new Uint16Array(triangles), 1))
    this.computeVertexNormals()
  }
}
