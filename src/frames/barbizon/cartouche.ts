import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'

import {sheet, spiralPath, tube} from '../lib/ornaments.ts'

/** A fan of spoon-cut lobes. Each starts at the narrow hinge by the sight edge and opens to a rolled scallop. The middle medallion spreads lower and wider than the corner shell. */
export function cartouche(corner: boolean, rest: RestingSurface, seat: RestingSurface, detail: number) {
  const ribs = corner ? 5 : 4
  const across = ribs * 6 * detail
  const along = 5 * detail
  return sheet(across + 2, along + 2, (column, row) => {
    // The margin flares slightly where it sinks into the wood, so even the four skirt corners have a proper face normal.
    const u = Math.min(1.008, Math.max(-0.008, (column - 1) / across))
    const t = Math.min(1.015, Math.max(-0.015, (row - 1) / along))
    const angle = (2 * u - 1) * (corner ? 0.88 : 1.13)
    const rib = Math.sin(Math.PI * ribs * u) ** 2
    const length = (corner ? 0.067 : 0.052) * (1 - 0.18 * Math.abs(2 * u - 1) ** 3) * (0.87 + 0.13 * rib)
    const radius = 0.006 + t * length
    const x = radius * Math.sin(angle)
    const y = (corner ? -0.038 : -0.023) + radius * Math.cos(angle) * (corner ? 1 : 0.68)
    if (row === 0 || column === 0 || row === along + 2 || column === across + 2) {
      return [x, y, rest(x, y) - 0.002]
    }
    const flute = (0.45 + 0.55 * rib) * Math.sin(t * Math.PI) ** 0.8
    const lip = t ** 5 * (0.6 + 0.4 * rib)
    return [x, y, seat(x, y) + 0.002 + 0.009 * flute + 0.004 * lip]
  }, {
    kind: 1,
    cavity: (column, row) => (row === 0 || row === along + 2 ? 0.8 : 0.25 + 0.7 * Math.cos((column - 1) / across * ribs * 2 * Math.PI)),
  })
}

/** A broad S-scroll which turns into a volute. The last handle of the Bézier follows the spiral’s tangent, so the two meet at the same place and heading at either tessellation. */
export function scroll(corner: boolean, rest: RestingSurface, seat: RestingSurface, detail: number) {
  const center: PlanePoint = corner ? [0.073, -0.064] : [0.071, -0.005]
  const radius = corner ? 0.016 : 0.013
  const turn = 1.15 * 2 * Math.PI
  const shrink = 0.24
  const coil = spiralPath(center, Math.PI, Math.PI + turn, radius, radius * shrink, 14 * detail)
  const [ex, ey] = coil[0]
  const start = corner ? [0.005, -0.022] : [0.009, -0.012]
  const shoulder = corner ? [0.062, 0.04] : [0.062, 0.045]
  const handle = corner ? 0.048 : 0.025
  const lead = Array.from({length: 8 * detail}, (_, i): PlanePoint => {
    const t = i / (8 * detail)
    const s = 1 - t
    return [s ** 3 * start[0] + 3 * s ** 2 * t * shoulder[0] + 3 * s * t ** 2 * (ex + handle * Math.log(shrink) / turn) + t ** 3 * ex, s ** 3 * start[1] + 3 * s ** 2 * t * shoulder[1] + 3 * s * t ** 2 * (ey + handle) + t ** 3 * ey]
  })
  return tube([...lead, ...coil], t => (0.0025 + (corner ? 0.009 : 0.007) * (1 - t) ** 1.1) * Math.min(1, (1 - t) / 0.035), seat, {
    foot: (x, y) => rest(x, y) - 0.002,
    kind: 2,
    sides: 4 * detail,
    flatten: 0.85,
  })
}
