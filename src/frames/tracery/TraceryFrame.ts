import type {PlanePoint} from '../lib/ornaments.ts'

import hsl from 'okhsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import fittedOrnaments from '../lib/fittedOrnaments.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, beadAndReel, carvingByPiece, legible, repeatPhase} from '../lib/materials/carving.ts'
import FrameMetalMaterial from '../lib/materials/FrameMetalMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet, triangles} from '../lib/ornaments.ts'
import rib from '../lib/rib.ts'

const imageDepth = -0.064
/** A recessed field between a pearled sight and a round outer rail. */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.053)
  .arc(0.008, -0.053, 0.5, {steps: 6})
  .line(0.013, -0.055)
  .ogee(0.023, -0.042, {steps: 6})
  .line(0.026, -0.045)
  .line(0.029, -0.042)
  .line(0.031, -0.045)
  .line(0.09, -0.045, {material: 1})
  .line(0.093, -0.039, {material: 0})
  .arc(0.109, -0.039, 0.5, {steps: 8})
  .arc(0.127, -0.072, -0.2, {steps: 6})
  .line(0.127, frameBack)
  .line(-0.005, frameBack)
const field = () => -0.044
/** One pointed blind arch and the little quatrefoil inside it, both cast proud of the field. */
function tracery(detail: number, plainSteps: number, plainCount: number) {
  const steps = plainSteps * detail
  const arch: Array<PlanePoint> = []
  // Two arcs rise from the springing points to meet at the point of the arch.
  for (let index = 0; index <= steps; index++) {
    const t = index / steps
    arch.push([-0.055 * (1 - t), 0.029 + 0.052 * t ** 0.8])
  }
  for (let index = 1; index <= steps; index++) {
    const t = index / steps
    arch.push([0.055 * t, 0.029 + 0.052 * (1 - t) ** 0.8])
  }
  const count = plainCount * detail
  const quatrefoil: Array<PlanePoint> = Array.from({length: count + 1}, (_, index) => {
    const angle = index / count * Math.PI * 2
    const radius = 0.0135 * (1 + 0.25 * Math.cos(4 * angle))
    return [Math.cos(angle) * radius, 0.052 + Math.sin(angle) * radius]
  })
  return [
    rib(arch, () => 0.004, field, {
      detail,
      flatten: 1.1,
      kind: 1,
    }),
    rib(quatrefoil, () => 0.0028, field, {
      detail,
      kind: 1,
      closed: true,
    }),
  ]
}
/** A rose window over the miter, its radiating lobes rising from a small central boss. */
function rose(detail: number) {
  const columns = 24 * detail
  const rings = 3 * detail
  return sheet(columns, rings + 1, (column, row) => {
    const angle = column / columns * Math.PI * 2
    const lobe = (1 + Math.cos(8 * angle)) / 2
    const share = Math.min(1, row / rings)
    const radius = 0.028 * share * (0.8 + 0.2 * lobe)
    const x = 0.058 + radius * Math.cos(angle)
    const y = 0.058 + radius * Math.sin(angle)
    const lift = row === rings + 1 ? -0.001 : 0.007 * (1 - 0.5 * share) * (1 - 0.35 * share * (1 - lobe))
    return [x, y, profile.heightAt(Math.max(x, y)) + lift]
  }, {
    kind: 2,
    pole: true,
    wrap: true,
  })
}

/** A gilded Gothic frame, its blind arcade interrupted by a rose window at each corner. */
export default class TraceryFrame extends PortraitFrame {
  override readonly description = 'A Gothic revival frame in water gilding: a continuous arcade of pointed blind arches, each holding a quatrefoil, stands proud of a darker, matte-gold field between a pearled sight edge and a rounded outer rail. Eight-lobed rose windows cover the miters.'
  override readonly front = profile.front + 0.007
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(79, 66, 65)
  override readonly title = 'Gothic tracery'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const bays = fittedOrnaments(halfWidth, halfHeight, {
      spacing: 0.11,
      inset: -0.015,
      limit: 100,
    })
    const molding = sweepProfile(profile, halfWidth, halfHeight)
    // Four roses, each 24 columns by three rings and a sunk edge, plus the molding.
    const fixed = molding.values().reduce((sum, part) => sum + triangles(part), 0) + 4 * 24 * 4 * 2
    // The arcade keeps its bays even on large works, with fewer pieces per rib where needed.
    const choices = [[5, 20], [3, 16], [2, 12]] as const
    // Each arch has two halves; both it and the closed quatrefoil have two rows across the rib.
    const [steps, count] = choices.find(([s, c]) => fixed + bays.length * (2 * s + c) * 4 <= frameTriangleBudget) ?? choices.at(-1)!
    return assembleFrame([
      ...molding,
      ...tracery(detail, steps, count).map(part => [0, place(part, bays)] as const),
      [0, place(rose(detail), corners(halfWidth, halfHeight, 0, 0))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.58,
      roughness: {
        burnished: 0.12,
        matte: 0.38,
      },
      relief: {
        depth: 0.0015,
        height: surface => carvingByPiece(surface, {
          members: footprint => {
            const sight = band(surface, -0.005, 0.008)
            const outer = band(surface, 0.093, 0.109)
            return legible(surface, beadAndReel(repeatPhase(surface, 0.012, 0), sight.t), 0.004, footprint).mul(sight.inside).mul(0.0014)
              .add(legible(surface, beadAndReel(repeatPhase(surface, 0.018, 0.101), outer.t), 0.005, footprint).mul(outer.inside).mul(0.0015))
          },
          ornaments: [[2, footprint => legible(surface, surface.along.mul(8).fract().sub(0.5).abs().smoothstep(0.05, 0.35).mul(0.4).add(0.4), 0.003, footprint).mul(0.0012)]],
        }),
      },
    }), new FrameMetalMaterial({metal: {
      bright: hsl.integer(76, 56, 48),
      dull: hsl.integer(65, 49, 30),
      roughness: 0.48,
    }})]
  }
}
