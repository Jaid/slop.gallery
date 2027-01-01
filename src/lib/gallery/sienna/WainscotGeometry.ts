import type {Wall} from '../../placement/wallGeometry.ts'
import type {Vec3} from '../types.ts'
import type {GrainMapping} from 'wood-materials'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {wallPosition} from '../../placement/wallGeometry.ts'
import {defaultBaseboardHeight, wallFace, wallOpeningTrim} from '../architectureDimensions.ts'
import {siennaChairRail} from '../sienna.ts'
import {wainscotFields, wallDressingSpans} from '../wainscot.ts'

type Edge = readonly [from: Vec3, to: Vec3]
/** A section through a molding: at each step, the front out of the wall’s center line and what the run up to it is made of. */
type Section = ReadonlyArray<readonly [step: number, front: number, inlay?: 'brass']>

const front = 0.14
const stile = 0.145
const railFoot = 1.29
/** From the underside of the chair rail up to its rounded nose, then back to the damask where the vestibule arches spring. */
const chairRail: Section = [
  [railFoot, front],
  [railFoot, 0.153],
  [1.296, 0.16],
  [1.305, 0.16],
  [1.31, 0.154],
  [1.32, 0.154],
  [1.329, 0.159],
  [1.341, 0.18],
  [1.346, 0.18],
  [1.346, 0.19],
  [1.354, 0.19, 'brass'],
  [1.354, 0.195],
  [1.361, 0.201],
  [1.379, 0.201],
  [1.392, 0.194],
  [siennaChairRail, 0.18],
  [siennaChairRail, wallFace],
]
/** From the frame inward: a raised bead, a thread of brass, a hollow and the broad bevel up to the field. */
const bevel = 0.123
const fieldFront = 0.153
const molding: Section = [
  [0, front],
  [0.01, 0.151],
  [0.019, 0.151],
  [0.019, 0.157],
  [0.024, 0.164],
  [0.032, 0.166],
  [0.04, 0.164],
  [0.045, 0.157],
  [0.045, 0.151],
  [0.055, 0.151, 'brass'],
  [0.06, 0.135],
  [0.067, 0.126],
  [0.08, 0.126],
  [bevel, fieldFront],
]
const horizontal: GrainMapping = (x, y, z) => [x, y + z * 0.45]
const vertical: GrainMapping = (x, y, z) => [y, x + z * 0.45]
/** The Sienna’s fielded walnut paneling. Ends miter like the baseboards, jambs take square ends and even a pier too slim for a field gets a stile. */
export default class WainscotGeometry {
  readonly brass: BufferGeometry
  readonly fields: BufferGeometry
  readonly frame: BufferGeometry

  constructor(walls: ReadonlyArray<Wall>) {
    const frame = new Facing
    const fields = new Facing
    const brass = new Facing
    let piece = 0
    for (const wall of walls) {
      const bottom = wall.baseboardHeight ?? defaultBaseboardHeight
      const low = bottom + 0.125
      const high = railFoot - 0.105
      const sweep = (section: Section, edge: (step: number, front: number) => Edge, grain: GrainMapping) => {
        let previous: Edge | undefined
        for (const [step, z, inlay] of section) {
          const next = edge(step, z)
          if (previous) {
            if (inlay) {
              brass.quad(wall, previous, next)
            } else {
              frame.quad(wall, previous, next, grain, piece)
            }
          }
          previous = next
        }
        piece++
      }
      const board = (left: number, right: number, base: number, top: number, grain: GrainMapping) => {
        frame.quad(wall, [[left, base, front], [right, base, front]], [[left, top, front], [right, top, front]], grain, piece++)
      }
      for (const [start, end] of wallDressingSpans(wall, wallOpeningTrim)) {
        const leftMiter = start === -wall.width / 2 ? wall.miters?.[0] ?? 0 : 0
        const rightMiter = end === wall.width / 2 ? wall.miters?.[1] ?? 0 : 0
        const left = start + leftMiter * front
        const right = end - rightMiter * front
        sweep(chairRail, (y, z) => [[start + leftMiter * z, y, z], [end - rightMiter * z, y, z]], horizontal)
        board(left, right, bottom, low, horizontal)
        board(left, right, high, railFoot, horizontal)
        // Half a stile extra at each end makes the outer stiles as wide as those shared by two bays.
        let from = left
        const bays = wainscotFields(left + stile / 2, right - stile / 2, {
          fieldWidth: 2,
          margin: stile / 2,
          minimum: 2 * bevel + 0.1,
        })
        for (const [u, width] of bays) {
          const a = u - width / 2
          const b = u + width / 2
          board(from, a, low, high, vertical)
          from = b
          // Four cuts of the same profile. At each step inward the piece gets shorter at both ends, cutting the miters.
          sweep(molding, (d, z) => [[a + d, low + d, z], [b - d, low + d, z]], horizontal)
          sweep(molding, (d, z) => [[b - d, low + d, z], [b - d, high - d, z]], vertical)
          sweep(molding, (d, z) => [[b - d, high - d, z], [a + d, high - d, z]], horizontal)
          sweep(molding, (d, z) => [[a + d, high - d, z], [a + d, low + d, z]], vertical)
          // Bookmatched veneer: the two leaves share a cut and open out about the middle of the field.
          const veneer: GrainMapping = (x, y) => [Math.abs(x - u) * 0.94 - y * 0.34, Math.abs(x - u) * 0.34 + y * 0.94]
          for (const [x0, x1] of [[a + bevel, u], [u, b - bevel]]) {
            fields.quad(wall, [[x0, low + bevel, fieldFront], [x1, low + bevel, fieldFront]], [[x0, high - bevel, fieldFront], [x1, high - bevel, fieldFront]], veneer, piece)
          }
          piece++
        }
        board(from, right, low, high, vertical)
      }
    }
    this.frame = frame.geometry()
    this.fields = fields.geometry()
    this.brass = brass.geometry()
  }

  dispose() {
    this.frame.dispose()
    this.fields.dispose()
    this.brass.dispose()
  }
}

/** The visible faces of one finish across all the walls. The grain belongs to the piece, not the merged mesh. */
class Facing {
  private readonly grain: Array<number> = []
  private readonly indices: Array<number> = []
  private readonly positions: Array<number> = []

  geometry() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    if (this.grain.length) {
      geometry.setAttribute('woodGrain', new Float32BufferAttribute(this.grain, 3))
    }
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }

  quad(wall: Wall, [a, b]: Edge, [c, d]: Edge, mapping?: GrainMapping, piece = 0) {
    const i = this.positions.length / 3
    for (const [x, y, z] of [a, b, c, d]) {
      this.positions.push(...wallPosition(wall, x, wall.center[1] + y, z))
      if (mapping) {
        this.grain.push(...mapping(x, y, z), piece)
      }
    }
    this.indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
}
