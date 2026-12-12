import type {Vec3} from 'math'

import latticeGeometry, {ring} from '#src/lib/gallery/curios/lattice.ts'

/** A skin through closed sections, with one fan closing each end. The section centers need not lie on a straight axis. */
export function loft<Section>(sections: ReadonlyArray<Section>, sides: number, at: (section: Section, angle: number) => Vec3) {
  const rings = sections.map(section => ring(sides, angle => ({position: at(section, angle)})))
  const center = (row: typeof rings[number]) => ({position: row.reduce<Vec3>(([x, y, z], {position: [px, py, pz]}) => [x + px / sides, y + py / sides, z + pz / sides], [0, 0, 0])})
  return latticeGeometry(rings, {
    start: center(rings[0]),
    end: center(rings.at(-1)!),
  })
}
