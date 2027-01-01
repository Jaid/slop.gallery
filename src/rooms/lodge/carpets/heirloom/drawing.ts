import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

import {dyes} from '../lib/palette.ts'

const {size: [width, depth]} = lodgeInterior.rug
/** how wide a square of the chart is, in meters */
export const cell = 0.004
/** squares from the middle of the carpet to its ends and to its sides */
export const columns = Math.round(width / 2 / cell)
export const rows = Math.round(depth / 2 / cell)

/** the steps a slanting edge climbs in, in squares: a weaver turns back at a warp a few rows at a time, so no slit in the cloth gets long */
type Steps = readonly [x: number, z: number]
/** nested dyes from the outside in, each from a share of the whole shape inward */
type Rings = ReadonlyArray<readonly [share: number, dye: number]>

const medallion = {
  steps: [5, 3] as Steps,
  /** steps from the middle to each of the four tips */
  count: 59,
  rings: [[1, dyes.charcoal], [0.93, dyes.cream], [0.87, dyes.madder], [0.62, dyes.ochre], [0.56, dyes.charcoal], [0.5, dyes.slate], [0.26, dyes.cream], [0.17, dyes.madder]] as Rings,
}
/** the latches along the medallion’s rim, in squares */
const latch = {
  length: 15,
  period: 23,
  width: 9,
}
const spot = {
  /** from the middle of the carpet, in squares */
  at: [columns - 137.5, rows - 125] as const,
  reach: 42,
  rings: [[1, dyes.ochre], [0.65, dyes.charcoal], [0.3, dyes.cream]] as Rings,
}
const border = {
  /** dyes of the stripes along the edge, each up to so many squares from it */
  stripes: [[15, dyes.charcoal], [19, dyes.cream], [62, dyes.madder], [67, dyes.cream], [75, dyes.charcoal]] as ReadonlyArray<readonly [until: number, dye: number]>,
  band: [19, 62] as const,
  reach: 17,
  /** about how long a diamond is */
  length: 49,
  rings: [[1, dyes.ochre], [0.66, dyes.charcoal], [0.34, dyes.cream]] as Rings,
}
/** The distance from the middle of a step to the middle of the shape. */
const stepped = (distance: number, step: number) => (Math.floor(distance / step) + 0.5) * step
const innermost = (rings: Rings, share: number) => rings.findLast(([from]) => share < from)?.[1]
const diamond = (dx: number, dz: number, reachX: number, reachZ: number, [stepX, stepZ]: Steps) => stepped(Math.abs(dx), stepX) / reachX + stepped(Math.abs(dz), stepZ) / reachZ
/** The dye of a square of the chart, counted from the middle of the carpet. */
export function dyeAt(column: number, row: number): number {
  const x = column + 0.5
  const z = row + 0.5
  const edge = Math.min(columns - x, rows - z)
  const stripe = border.stripes.find(([until]) => edge < until)
  if (stripe) {
    const inBand = edge > border.band[0] && edge < border.band[1]
    return inBand && chain(x, z) || stripe[1]
  }
  const [stepX, stepZ] = medallion.steps
  const reachX = stepX * medallion.count
  const reachZ = stepZ * medallion.count
  const inMedallion = innermost(medallion.rings, diamond(x, z, reachX, reachZ, medallion.steps))
  if (inMedallion !== undefined) {
    return inMedallion
  }
  // Latches stand on the rim in whole columns, as far apart across the middle as anywhere. None stands on the tips, where it would join its mirror image into a bar.
  const isLatch = Math.abs(x % latch.period - latch.period / 2) < latch.width / 2 && x < reachX - latch.period
  if (isLatch && z < (1 - stepped(x, latch.period) / reachX) * reachZ + latch.length) {
    return dyes.charcoal
  }
  return innermost(spot.rings, diamond(x - spot.at[0], z - spot.at[1], spot.reach, spot.reach, [3, 3])) ?? dyes.rust
}

/** The chain of whole diamonds in the border, which turns every corner through a diamond that stands on the miter. */
function chain(x: number, z: number) {
  const middle = (border.band[0] + border.band[1]) / 2
  const along = columns - x < rows - z ? [z, rows, columns - x] as const : [x, columns, rows - z] as const
  const [at, end, edge] = along
  const turn = end - middle
  if (at > turn - border.reach) {
    return innermost(border.rings, diamond(at - turn, edge - middle, border.reach, border.reach, [2, 2]))
  }
  const run = (turn - border.reach) * 2
  const period = run / Math.round(run / border.length)
  const offset = (at + run / 2) % period - period / 2
  return innermost(border.rings, diamond(offset, edge - middle, period / 2, border.reach, [3, 2]))
}
