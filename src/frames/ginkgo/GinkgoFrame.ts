import hsl from 'okhsl'
import {float, smoothstep} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import fittedOrnaments from '../lib/fittedOrnaments.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, beadAndReel, carvingByPiece, legible, repeatPhase, ribbon} from '../lib/materials/carving.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet, triangles, tube} from '../lib/ornaments.ts'

const imageDepth = -0.062
/** A narrow beaded sight, a shallow field for the leaves, a rope and an outer cove. */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.053)
  .arc(0.007, -0.053, 0.5, {steps: 6})
  .line(0.012, -0.056)
  .arc(0.025, -0.045, -0.16, {steps: 5})
  .arc(0.094, -0.045, 0.16, {steps: 10})
  .line(0.097, -0.042)
  .arc(0.111, -0.042, 0.5, {steps: 8})
  .arc(0.128, -0.075, -0.2, {steps: 6})
  .line(0.128, frameBack)
  .line(-0.005, frameBack)
/** A fan-shaped ginkgo leaf, with its split tip and gently undulating margin. Its edge sinks into the molding; its veins are chased into the gilding. */
function leaf(detail: number, plainColumns: number, plainRings: number) {
  const columns = plainColumns * detail
  const rings = plainRings * detail
  return sheet(columns, rings + 1, (column, row) => {
    const t = column / columns * 2 - 1
    const angle = Math.PI / 2 + t * 1.08
    const share = Math.min(1, row / rings)
    const split = 0.26 * Math.exp(-((t / 0.14) ** 2))
    const scallop = 0.025 * Math.cos(t * Math.PI * 3)
    const radius = 0.061 * share * (1 - split + scallop)
    const x = Math.cos(angle) * radius
    const y = 0.035 + Math.sin(angle) * radius
    const lift = row === rings + 1 ? -0.0015 : 0.0035 * Math.sin(Math.PI * share * 0.82) * (0.95 + 0.05 * Math.cos(t * Math.PI * 3))
    return [x, y, profile.heightAt(y) + lift]
  }, {
    kind: 1,
    pole: true,
  })
}
/** A winding stem under the fans. Adjacent copies meet and the blade grows from its high point. */
function stem(detail: number) {
  const points = Array.from({length: 3 * detail + 1}, (_, index) => {
    const t = index / (3 * detail)
    return [(t - 0.5) * 0.14, 0.028 + 0.007 * Math.sin(Math.PI * t)] as const
  })
  return tube(points, () => 0.0025, (_, y) => profile.heightAt(y), {
    sides: 2 * detail,
    flatten: 0.8,
    kind: 3,
  })
}
/** A small flower at the miter, its petals radiating from a raised heart. */
function cornerFlower(detail: number) {
  const columns = 24 * detail
  const rings = 3 * detail
  return sheet(columns, rings + 1, (column, row) => {
    const angle = column / columns * Math.PI * 2
    const petal = (1 + Math.cos(angle * 8)) / 2
    const share = Math.min(1, row / rings)
    const radius = 0.026 * share * (0.82 + 0.18 * petal)
    const x = 0.061 + Math.cos(angle) * radius
    const y = 0.061 + Math.sin(angle) * radius
    const lift = row === rings + 1 ? -0.0015 : 0.007 * (1 - 0.55 * share) * (1 - 0.35 * share * (1 - petal))
    return [x, y, profile.heightAt(Math.max(x, y)) + lift]
  }, {
    kind: 2,
    pole: true,
    wrap: true,
  })
}

/** An Art Nouveau frame of gilded ginkgo leaves joined by a winding stem. */
export default class GinkgoFrame extends PortraitFrame {
  override readonly description = 'An Art Nouveau frame in warm water gilding: fan-shaped ginkgo leaves with split tips and fine radiating veins grow from a winding stem across a softly rounded field, with an eight-petaled flower at each miter, a pearled sight edge and a ribbon wound around the outer rail.'
  override readonly front = profile.front + 0.007
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(80, 68, 67)
  override readonly title = 'Ginkgo gilt'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const repeats = fittedOrnaments(halfWidth, halfHeight, {
      spacing: 0.14,
      inset: 0.005,
      limit: 92,
    })
    const molding = sweepProfile(profile, halfWidth, halfHeight)
    // Four flowers, each 24 columns by three rings and a sunk edge, plus the molding.
    const fixed = molding.values().reduce((sum, part) => sum + triangles(part), 0) + 4 * 24 * 4 * 2
    // Keep the same number of leaves at every quality; larger works cut each one more simply to fit.
    const choices = [[16, 5], [12, 4], [10, 3], [8, 2]] as const
    // Each leaf has a sunk edge; its stem has three segments and four rows.
    const [columns, rings] = choices.find(([c, r]) => fixed + repeats.length * (2 * c * (r + 1) + 24) <= frameTriangleBudget) ?? choices.at(-1)!
    return assembleFrame([
      ...molding,
      [0, place(stem(detail), repeats)],
      [0, place(leaf(detail, columns, rings), repeats)],
      [0, place(cornerFlower(detail), corners(halfWidth, halfHeight, 0, 0))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.48,
      roughness: {
        burnished: 0.13,
        matte: 0.34,
      },
      relief: {
        depth: 0.002,
        height: surface => carvingByPiece(surface, {
          members: footprint => {
            const sight = band(surface, -0.005, 0.007)
            const outer = band(surface, 0.097, 0.111)
            return legible(surface, beadAndReel(repeatPhase(surface, 0.012, 0), sight.t), 0.004, footprint).mul(sight.inside).mul(0.0014)
              .add(legible(surface, ribbon(repeatPhase(surface, 0.02, 0.104), outer.t), 0.005, footprint).mul(outer.inside).mul(0.0016))
          },
          ornaments: [
            [1, footprint => {
              // Veins fan out from the base rather than converging at the outer edge.
              const veins = surface.along.mul(24).fract().sub(0.5).abs().smoothstep(0.12, 0.42)
              return legible(surface, veins.mul(0.65).add(0.2).mul(smoothstep(0.08, 0.35, surface.across)), 0.0025, footprint).mul(0.0015)
            }],
            [2, footprint => {
              const petals = surface.along.mul(8).fract().sub(0.5).abs().smoothstep(0.06, 0.35)
              return legible(surface, float(0.45).add(petals.mul(0.4)), 0.003, footprint).mul(0.0015)
            }],
          ],
        }),
      },
    })]
  }
}
