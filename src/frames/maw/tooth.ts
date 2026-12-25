import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'

import {lerp} from 'math'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'

import {ornament} from '../lib/frameGeometry.ts'

/** The root is left open under the gum. From there the enamel swells over a shoulder, flattening into a bowed cutting edge on an incisor or hooking back to a single cusp on a fang. Local xy in meters stays in the UVs so the moving crown can recover its hinge. */
export default function tooth({width, length, tip}: {
  length: number
  tip: number
  width: number
}, lean: number, kind: number, sides: number, spans: number) {
  const cos = Math.cos(lean)
  const sin = Math.sin(lean)
  const pointed = tip === 0
  const at = (t: number, angle: number): LatticePoint => {
    const shoulder = Math.sin(Math.PI * t)
    const across = Math.cos(angle)
    const halfWidth = width * (lerp(0.33, tip, t) + 0.24 * shoulder)
    const x = across * halfWidth
    // The lip edge rounds away at either corner; the longer canine comes inward as it grows.
    const axial = length * (1.25 * t - 0.25 - (pointed ? 0 : 0.12) * t ** 3 * across ** 2)
    const cheek = width * ((0.21 + 0.22 * shoulder) * (1 - t) * Math.sin(angle) + 0.13 * shoulder - (pointed ? 0.31 : 0.08) * t ** 2)
    return {position: [x, -cos * axial + sin * cheek, sin * axial + cos * cheek]}
  }
  const rows = Array.from({length: spans + (pointed ? 0 : 1)}, (_, row) => Array.from({length: sides}, (_unused, side) => at(row / spans, -Math.PI * 2 * side / sides)))
  return ornament(latticeGeometry(rows, {end: pointed ? at(1, 0) : undefined}), {kind})
}
