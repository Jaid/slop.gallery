import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {Color} from 'three/webgpu'

import latticeGeometry, {ring} from '#src/lib/gallery/curios/lattice.ts'

import {tintedPoint, vertexColor} from '../lib/pigment.ts'

type Section = readonly [radius: number, height: number, color: Color]
const cap = ([point]: ReadonlyArray<LatticePoint>): LatticePoint => ({
  position: [0, point.position[1], 0],
  values: point.values,
})
/** A glazed or iced profile, from the top center out, over the lip and down to the foot. Each ring can change shape and color around its circumference. */
export function turned(sides: number, sections: ReadonlyArray<((angle: number) => Section) | Section>) {
  const rows = sections.map(section => ring(sides, angle => {
    const [r, y, color] = typeof section === 'function' ? section(angle) : section
    return tintedPoint([r * Math.sin(angle), y, r * Math.cos(angle)], color)
  }))
  return latticeGeometry(rows, {
    start: cap(rows[0]),
    end: cap(rows.at(-1)!),
    extra: vertexColor,
  })
}
