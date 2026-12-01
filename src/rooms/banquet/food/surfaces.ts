import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Color} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'

export const tau = 2 * Math.PI
export const ring = (count: number, at: (angle: number) => LatticePoint) => Array.from({length: count}, (_, i) => at(tau * i / count))
export const vertexColor = {
  name: 'color',
  size: 3,
} as const
export const tinted = (position: Vec3, color: Color): LatticePoint => ({
  position,
  values: color.toArray(),
})

type Section = readonly [radius: number, height: number, color: Color]
const cap = ([point]: ReadonlyArray<LatticePoint>): LatticePoint => ({
  position: [0, point.position[1], 0],
  values: point.values,
})
/** A glazed or iced profile, from the top center out, over the lip and down to the foot. Each ring can change shape and color around its circumference. */
export function turned(sides: number, sections: ReadonlyArray<((angle: number) => Section) | Section>) {
  const rows = sections.map(section => ring(sides, angle => {
    const [r, y, color] = typeof section === 'function' ? section(angle) : section
    return tinted([r * Math.sin(angle), y, r * Math.cos(angle)], color)
  }))
  return latticeGeometry(rows, {
    start: cap(rows[0]),
    end: cap(rows.at(-1)!),
    extra: vertexColor,
  })
}

/** A cross-section perpendicular to a curved spine in the x/z plane. `along` goes from the left tip (−1) to the right tip (+1); `out` points to the outside of the bend. */
export function onBend(along: number, span: number, rx: number, rz: number, out: number, y: number): Vec3 {
  const sin = Math.sin(along * span)
  const cos = Math.cos(along * span)
  const normal = Math.hypot(rz * sin, rx * cos)
  return [rx * sin + out * rz * sin / normal, y, rz * (cos - (1 + Math.cos(span)) / 2) + out * rx * cos / normal]
}
