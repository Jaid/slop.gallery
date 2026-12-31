import type {Vec3} from '#src/lib/gallery/types.ts'

import {knotLightHousingSize} from 'knot-materials/KnotLightPanels.ts'
import {BufferGeometry, Color, Float32BufferAttribute} from 'three/webgpu'

import {banquet, banquetLedSlots, banquetCeilingUnderside as level} from '#src/lib/gallery/banquet.ts'

/** a rectangle on the ceiling, around its middle in the room’s frame */
export type Bay = {
  halfX: number
  halfZ: number
  x: number
  z: number
}
/** A profile across the edge of a bay, from point to point: how far inside of its edge and how far under the ceiling it runs, in meters, and the color from there up to the next point, as packed sRGB. */
type Section = ReadonlyArray<readonly [inset: number, drop: number, color?: number]>

/** the whole ceiling, wall to wall */
export const ceiling: Bay = {
  x: 0,
  z: 0,
  halfX: banquet.size[0] / 2,
  halfZ: banquet.size[1] / 2,
}
/** the housings of the LED panes */
export const panes = banquetLedSlots.map(({position: [x, , z]}): Bay => ({
  x: x - banquet.center[0],
  z: z - banquet.center[1],
  halfX: knotLightHousingSize[0] / 2,
  halfZ: knotLightHousingSize[2] / 2,
}))
/** how thick it is, up to its outside, which only the sun’s shadow map sees */
const thickness = 0.18
const outside = 0xE2_DD_CD
/** The corners of a bay, `inset` inside of its edge and `drop` under the ceiling, clockwise in plan. */
const corners = ({x, z, halfX, halfZ}: Bay, inset: number, drop: number): Array<Vec3> => {
  const [w, h, y] = [halfX - inset, halfZ - inset, level - drop]
  return [[x - w, y, z - h], [x + w, y, z - h], [x + w, y, z + h], [x - w, y, z + h]]
}

/** The lining of the Banquet’s ceiling as one mesh: profiles run round it and round its panes, mitered at their corners, and the plain field between them. */
export default class Lining {
  private readonly indices: Array<number> = []
  private readonly pigments: Array<number> = []
  private readonly positions: Array<number> = []
  private readonly tint = new Color

  /** Adds a convex face, clockwise in plan. */
  face(points: ReadonlyArray<Vec3>, color: number) {
    const offset = this.positions.length / 3
    const {r, g, b} = this.tint.setHex(color)
    for (const point of points) {
      this.positions.push(...point)
      this.pigments.push(r, g, b)
    }
    for (let i = 2; i < points.length; i++) {
      this.indices.push(offset, offset + i - 1, offset + i)
    }
  }

  /** Closes it on top and returns its geometry and what things thrown at it hit, which is exactly its visible underside. */
  finish() {
    const collision: [Float32Array, Uint32Array] = [new Float32Array(this.positions), new Uint32Array(this.indices)]
    this.face(corners(ceiling, 0, -thickness).toReversed(), outside)
    this.run(ceiling, [[0, -thickness, outside], [0, 0]])
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('pigment', new Float32BufferAttribute(this.pigments, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return {
      geometry,
      collision,
    }
  }

  /** Runs a profile round a bay and returns the corners of what it leaves open in its middle. */
  run(bay: Bay, section: Section) {
    let outer = corners(bay, section[0][0], section[0][1])
    for (let i = 1; i < section.length; i++) {
      const inner = corners(bay, section[i][0], section[i][1])
      for (const [side, corner] of outer.entries()) {
        const next = (side + 1) % outer.length
        this.face([corner, outer[next], inner[next], inner[side]], section[i - 1][2]!)
      }
      outer = inner
    }
    return outer
  }
}
