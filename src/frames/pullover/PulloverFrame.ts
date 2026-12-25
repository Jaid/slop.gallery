import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
import type {KnitPlace} from '../lib/materials/knitting.ts'
import type {PlanePoint} from '../lib/ornaments.ts'
import type {RingPlace, RingPoint} from '../lib/ringSweep.ts'

import {clamp} from 'math'
import hsl from 'okhsl'
import {float, select, vec2} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {joinFrame, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import WoolMaterial, {knitChart, ringPhase, WoolFuzz} from '../lib/materials/knitting.ts'
import {smoothPath} from '../lib/ornaments.ts'
import {puffed, ringSweep} from '../lib/ringSweep.ts'

const imageDepth = -0.058
const reach = 0.1495
const round = 0.034
/** how wide a stitch is and how many of them a repeat of the pattern has */
const stitch = 0.0072
const repeat = 24
const back = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, imageDepth + 0.004)
  .line(0.055, imageDepth + 0.004)
  .line(0.055, frameBack)
  .line(-0.004, frameBack)
/** The neckband, folded over once, the stuffed body and the waistband, from the picture outward, each with the number of rows it has been knitted in. */
const bands: ReadonlyArray<{
  /** where a round of it lies, for counting its stitches */
  at: number
  outline: ReadonlyArray<PlanePoint>
  rows: number
}> = [
  {
    at: 0.012,
    outline: [[0.004, -0.078], [-0.0035, -0.064], [-0.0045, -0.046], [0.0015, -0.03], [0.013, -0.023], [0.0245, -0.0275], [0.0295, -0.0395]],
    rows: 11,
  },
  {
    at: 0.074,
    outline: [[0.0295, -0.0395], [0.036, -0.022], [0.052, -0.0035], [0.074, 0.0045], [0.096, -0.0035], [0.1115, -0.021], [0.1175, -0.0385]],
    rows: 21,
  },
  {
    at: 0.132,
    outline: [[0.1175, -0.0385], [0.124, -0.0275], [0.1345, -0.026], [0.143, -0.0355], [0.1455, -0.053], [0.142, -0.073], [0.131, -0.0915]],
    rows: 13,
  },
]
const starts = bands.map((_, i) => bands.slice(0, i).reduce((sum, band) => sum + band.rows, 0))
/** An eight-petaled snow rose of the old Norwegian mittens, a small cross between two of them, snow and a border on either side. */
function chart() {
  const rows = Array.from({length: bands[1].rows}, (_, i) => Array.from({length: repeat}, (_unused, j) => {
    const y = Math.abs(i - 10)
    if (y === 10) {
      return j % 2 ? 'g' : 'c'
    }
    if (y === 9) {
      return 'r'
    }
    const [u, v] = [Math.abs(j - 12), y]
    const [long, short] = [Math.max(u, v), Math.min(u, v)]
    if (short >= Math.max(1, long - 4) && short <= Math.min(long - 1, 4) && long <= 8) {
      return 'c'
    }
    const w = Math.min(j, repeat - j)
    if (w + v === 2 || w + v === 0) {
      return 'c'
    }
    if (w === 0 && v === 5 || w === 2 && v === 7 || w === 1 && v === 7) {
      return w === 0 ? 'y' : 'r'
    }
    return 'r'
  }).join(''))
  const band = (count: number, stripes: ReadonlyArray<number>) => Array.from({length: count}, (_, i) => (stripes.includes(i) ? 'c' : 'g').repeat(repeat))
  // The chart is drawn as it is worn, the waistband at the top, as its first line is the last row.
  return [...band(bands[2].rows, [8]), ...rows, ...band(bands[0].rows, [])]
}
/** How the wool gives at a place: a little slack along the sides, folds where the corners gather it. */
function slack({straight, turned}: RingPlace) {
  const corner = Math.sin(turned * 2) ** 2
  return {
    bulge: 0.0034 * Math.sin(straight * 13 + turned * 3) + 0.0026 * Math.sin(straight * 31 + 1.3),
    fold: corner * 0.0075 * Math.sin(turned * 14) + 0.0022 * Math.sin(straight * 23 + turned * 9),
  }
}

/** A Christmas sweater with a picture looking out of it. */
export default class PulloverFrame extends PortraitFrame {
  override readonly description = 'This time it is a sweater all the way through. A stuffed roll of cranberry wool goes round the picture in one piece, knitted in the round with a folded neckband and a ribbed waistband in fir green. Snow roses from an old Norwegian mitten follow each other round the yoke. Every stitch is there, down to the two plies of the yarn, and the wool bunches up at the corners the way sleeves do.'
  override readonly front = 0.0225
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = reach
  override readonly tint = hsl.integer(22, 88, 38)
  override readonly title = 'Christmas sweater'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const points = bands.flatMap(({outline, rows}, i) => {
      const line = smoothPath(outline, detail)
      const lengths = line.map((_, j) => line.slice(1, j + 1).reduce((sum, [r, z], k) => sum + Math.hypot(r - line[k][0], z - line[k][1]), 0))
      const total = lengths.at(-1)!
      return line.slice(i ? 1 : 0).map(([r, z], j) => ({
        r,
        z,
        row: starts[i] + lengths[j + (i ? 1 : 0)] / total * rows,
      }))
    })
    const section = (place: RingPlace) => {
      const {bulge, fold} = slack(place)
      return points.map(({r, z, row}): RingPoint => {
        const loose = Math.max(0, Math.sin(Math.PI * clamp((r - 0.02) / 0.115, 0, 1)))
        const seam = Math.exp(-(((r - 0.0295) / 0.006) ** 2)) + Math.exp(-(((r - 0.1175) / 0.006) ** 2))
        const deep = Math.min(1, seam + Math.max(0, (-0.045 - z) / 0.04))
        return [r + loose * bulge * 0.5, z + loose * (bulge + fold * Math.sin(r * 60)), z > -0.045 || r > 0.02 ? deep : 0.4 * deep, row]
      })
    }
    const options = {
      corner: 6 * detail,
      most: 6 * detail,
      piece: 0.1 / detail,
      round,
    }
    const layers = [0.0014, 0.0032].map((by, layer) => ringSweep(x, y, place => puffed(section(place), by).map(([r, z, , row]) => [Math.min(reach, r), z, layer, row] as const), options))
    return joinFrame([...sweepProfile(back, x, y), [0, ringSweep(x, y, section, options)], ...layers.map(layer => [1, layer] as const)])
  }

  protected override createMaterials() {
    const {dye} = knitChart(chart(), {
      c: hsl.integer(84, 40, 92),
      g: hsl.integer(154, 62, 30),
      r: hsl.integer(22, 92, 37),
      y: hsl.integer(80, 78, 70),
    })
    const place = (surface: FrameSurface): KnitPlace => {
      const row = surface.across
      const rib = (radius: number) => ringPhase(surface, round + radius, stitch * repeat).mul(repeat)
      const inNeck = row.lessThan(starts[1])
      const inWaist = row.greaterThan(starts[2])
      const column = select(inNeck, rib(bands[0].at), select(inWaist, rib(bands[2].at), rib(bands[1].at)))
      // Two stitches up, two stitches down, wherever it has to stretch.
      const ribbed = column.mul(Math.PI / 2).sub(Math.PI / 4).cos().smoothstep(-0.55, 0.55).sub(0.5).mul(0.0042)
      return {
        column,
        relief: select(inNeck.or(inWaist), ribbed, float(0)),
        row,
      }
    }
    const wool = new WoolMaterial({
      dye: (at, _surface, footprint) => dye(at, footprint),
      place,
      size: stitch,
    })
    return [wool, new WoolFuzz({dye: surface => {
      const {column, row} = place(surface)
      return dye(vec2(column, row).sub(0.5), float(3))
    }})]
  }
}
