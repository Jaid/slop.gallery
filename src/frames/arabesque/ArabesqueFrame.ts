import hsl from 'okhsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import fittedOrnaments from '../lib/fittedOrnaments.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, beadAndReel, carvingByPiece, legible, repeatPhase} from '../lib/materials/carving.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {curled, sheet, smoothPath, triangles} from '../lib/ornaments.ts'
import rib from '../lib/rib.ts'

const imageDepth = -0.064
const gold = 0
const lacquer = 1
/** A black lacquer frieze between the gold sight edge and outer moldings. */
const profile = FrameProfile.from([-0.005, imageDepth], gold)
  .line(-0.005, -0.053)
  .arc(0.008, -0.053, 0.5, {steps: 6})
  .line(0.013, -0.055)
  .ogee(0.024, -0.039, {steps: 6})
  .line(0.028, -0.045)
  .line(0.087, -0.045, {material: lacquer})
  .line(0.091, -0.038, {material: gold})
  .arc(0.106, -0.038, 0.5, {steps: 8})
  .arc(0.127, -0.072, -0.2, {steps: 6})
  .line(0.127, frameBack)
  .line(-0.005, frameBack)
const field = () => -0.044
/** One of two mirrored volutes springing from the continuous stem. */
function vine(detail: number, pathSteps: number, curlSteps: number) {
  const path = smoothPath([[-0.049, 0.062], [-0.06, 0.07], [-0.053, 0.079], [-0.039, 0.077]], pathSteps * detail)
  const curledPath = curled(path, 0.006, 0.75, curlSteps * detail)
  const branch = rib(curledPath, t => 0.003 * (1 - 0.55 * t), field, {
    detail,
    flatten: 1.2,
    kind: 1,
  })
  return place(branch, [
    {position: [0, 0, 0]},
    {
      position: [0, 0.114, 0],
      angle: Math.PI,
    },
  ])
}
/** A gently waved stem joining each repeat to the next, with branches rising from it. */
function stem(detail: number, plainSteps: number) {
  const points = Array.from({length: plainSteps * detail + 1}, (_, index) => {
    const t = index / (plainSteps * detail)
    return [(t - 0.5) * 0.14, 0.057 + 0.006 * Math.sin(Math.PI * 2 * t)] as const
  })
  return rib(points, () => 0.0024, field, {
    detail,
    kind: 1,
  })
}
/** A pointed leaf sprouting from the stem, raised along its midrib. */
function leaf(detail: number, plainColumns: number) {
  const columns = plainColumns * detail
  const across = 2 * detail
  return sheet(columns, across + 2, (column, row) => {
    const u = column / columns
    const v = Math.min(1, Math.max(-1, (row - 1) / across * 2 - 1))
    const half = 0.008 * Math.sin(Math.PI * u) * v
    const x = -0.002 - 0.025 * u - half * 0.55
    const y = 0.056 + 0.022 * u - half * 0.83
    const lift = row === 0 || row === across + 2 ? -0.001 : 0.004 * Math.sin(Math.PI * u) * (0.55 + 0.45 * (1 - v * v))
    return [x, y, field() + lift]
  }, {kind: 2})
}
/** An eight-pointed star on each miter, with a raised central boss. */
function star(detail: number) {
  const columns = 16 * detail
  const rings = 3 * detail
  return sheet(columns, rings + 1, (column, row) => {
    const angle = column / columns * Math.PI * 2 + Math.PI / 8
    const point = Math.abs(Math.cos(angle * 4)) ** 3
    const share = Math.min(1, row / rings)
    const radius = 0.028 * share * (0.58 + 0.42 * point)
    const x = 0.057 + radius * Math.cos(angle)
    const y = 0.057 + radius * Math.sin(angle)
    const lift = row === rings + 1 ? -0.001 : 0.006 * (1 - 0.6 * share) * (1 - 0.3 * share * (1 - point))
    return [x, y, profile.heightAt(Math.max(x, y)) + lift]
  }, {
    kind: 3,
    pole: true,
    wrap: true,
  })
}

/** Renaissance-inspired gilt scrolls over black lacquer, framed by bright moldings. */
export default class ArabesqueFrame extends PortraitFrame {
  override readonly description = 'A Renaissance-inspired frame of bright water gilding and black lacquer: slender gold vines curl into paired volutes across a dark frieze, each with pointed leaves, while eight-pointed stars cover the miters. Pearls and rounded moldings enclose the scrolling work.'
  override readonly front = profile.front + 0.006
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(77, 65, 58)
  override readonly title = 'Gilt arabesque'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const repeats = fittedOrnaments(halfWidth, halfHeight, {
      spacing: 0.14,
      inset: 0.005,
      limit: 70,
    })
    const molding = sweepProfile(profile, halfWidth, halfHeight)
    // Four stars, each 16 columns by three rings and a sunk edge, plus the molding.
    const fixed = molding.values().reduce((sum, part) => sum + triangles(part), 0) + 4 * 16 * 4 * 2
    // Preserve the scrolls' spacing on large works by simplifying each repeat rather than stretching a few across the frieze.
    const choices = [[4, 2, 4, 6], [3, 1, 4, 4], [3, 1, 2, 3]] as const
    // Count the stem, the two three-span volutes and the two leaves with their sunk edges.
    const [stemSteps, pathSteps, curlSteps, leafColumns] = choices.find(([stemCount, pathCount, curlCount, leafCount]) => fixed + repeats.length * (stemCount * 4 + (3 * pathCount + curlCount) * 8 + leafCount * 16) <= frameTriangleBudget) ?? choices.at(-1)!
    // The second leaf turns half a revolution about the middle of the frieze.
    const leaves = place(leaf(detail, leafColumns), [
      {position: [0, 0, 0]},
      {
        position: [0, 0.114, 0],
        angle: Math.PI,
      },
    ])
    return assembleFrame([
      ...molding,
      [gold, place(stem(detail, stemSteps), repeats)],
      [gold, place(vine(detail, pathSteps, curlSteps), repeats)],
      [gold, place(leaves, repeats)],
      [gold, place(star(detail), corners(halfWidth, halfHeight, 0, 0))],
    ])
  }

  protected override createMaterials() {
    return [
      new GiltMaterial({
        burnishedReflections: true,
        crackle: false,
        grime: 0.45,
        roughness: {
          burnished: 0.11,
          matte: 0.34,
        },
        relief: {
          depth: 0.0015,
          height: surface => carvingByPiece(surface, {
            members: footprint => {
              const sight = band(surface, -0.005, 0.008)
              const outer = band(surface, 0.091, 0.106)
              return legible(surface, beadAndReel(repeatPhase(surface, 0.012, 0), sight.t), 0.004, footprint).mul(sight.inside).mul(0.0014)
                .add(legible(surface, beadAndReel(repeatPhase(surface, 0.018, 0.098), outer.t), 0.005, footprint).mul(outer.inside).mul(0.0015))
            },
            ornaments: [[2, footprint => legible(surface, surface.across.sub(0.5).abs().smoothstep(0.1, 0).mul(0.4).add(0.4), 0.003, footprint).mul(0.0012)]],
          }),
        },
      }),
      new FramePaintMaterial({
        color: hsl.integer(72, 16, 12),
        roughness: 0.35,
        clearcoat: 0.45,
        grime: 0.1,
      }),
    ]
  }
}
