import type {Placement} from '../lib/frameGeometry.ts'
import type {PlanePoint} from '../lib/ornaments.ts'

import {lerp} from 'math'
import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {float} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {carvingByPiece, legible} from '../lib/materials/carving.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet, smoothPath, tube} from '../lib/ornaments.ts'

const imageDepth = -0.058
const gold = 0
const lacquer = 1
const leafKind = 1
const bed = -0.036
/** A single gold wire runs through the green channel. At each miter it breaks into petioles. */
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.052)
  .arc(0.006, -0.052, 0.45, {steps: 5})
  .ogee(0.032, -0.033, {steps: 8})
  .arc(0.041, -0.033, 0.4, {steps: 5})
  .line(0.043, bed)
  .line(0.074, bed, {material: lacquer})
  .line(0.077, -0.031, {material: gold})
  .arc(0.091, -0.037, 0.35, {steps: 7})
  .arc(0.083, -0.065, -0.21, {steps: 5})
  .line(0.083, frameBack, {material: lacquer})
  .line(-0.004, frameBack)
/** A blade of beaten gold growing along +y, in units of leaf length. The notch divides two uneven lobes. Both faces reach the same wavy edge, so the overhanging fans are solid seen from behind as well. */
function leaf(detail: number) {
  const columns = 32 * detail
  const rings = 4 * detail
  const face = (back: boolean) => sheet(columns, rings, (column, row) => {
    const s = 2 * column / columns - 1
    const v = row / rings
    const angle = s * (1.09 + 0.26 * v) + 0.12 * v * v
    const notch = 0.33 * Math.exp(-((s / 0.095) ** 2))
    const fold = Math.cos(s * 4 * Math.PI + 0.65 * v + s * s)
    const radius = v * (0.94 - 0.06 * s * s - notch + 0.041 * fold + 0.016 * Math.sin(9 * s))
    const curl = v * (0.31 + 0.06 * s + 0.075 * s * s + 0.063 * fold * v) + 0.07 * Math.sin(Math.PI * v)
    const thickness = 0.034 * Math.sin(Math.PI * v) * (1 - s * s)
    return [radius * Math.sin(angle), radius * Math.cos(angle), curl + (back ? -thickness : thickness)]
  }, {
    back,
    pole: true,
    kind: leafKind,
  })
  const faces = [face(false), face(true)]
  const blade = mergeGeometries(faces)
  for (const part of faces) {
    part.dispose()
  }
  return blade
}
const channelFloor = () => bed
const stemRadius = 0.0032
const hingeZ = bed + stemRadius * 0.6
const large = {
  x: 0.05,
  y: 0.053,
  length: 0.092,
}
const left = {
  x: -0.109,
  y: 0.069,
}
const down = {
  x: 0.067,
  y: -0.061,
}
/** The large fan breaks the miter on the diagonal; two smaller ones lean back over its rails. */
const hinges: ReadonlyArray<Placement> = [
  {
    position: [large.x, large.y, hingeZ],
    angle: -0.76,
    scale: large.length,
  },
  {
    position: [left.x, left.y, hingeZ],
    angle: 1.05,
    scale: 0.063,
  },
  {
    position: [down.x, down.y, hingeZ],
    angle: -2.12,
    scale: 0.052,
  },
]
/** The wire sweeps from fan to fan rather than crossing a pinstripe at the miters. In the top member’s coordinates the spray at its left end has turned a quarter turn. Its little stalk and the one on the right split tangentially away from the wire. */
function wire(half: number, detail: number, fullSpray: boolean) {
  const start = -half - large.y
  const end = half + large.x
  const at = (x: number): PlanePoint => {
    const t = (x - start) / (end - start)
    return [x, lerp(large.x, large.y, t) + Math.sin(t * Math.PI) * (0.008 + 0.014 * Math.cos(t * Math.PI))]
  }
  const arc = Array.from({length: 16 * detail + 1}, (_, i) => at(lerp(start, end, i / (16 * detail))))
  const tip = (x: number, y: number, dir: number) => smoothPath([at(x - dir * 0.088), at(x - dir * 0.072), [x - dir * 0.03, y - 0.012], [x, y]], 3 * detail)
  const options = {sides: 4 * detail}
  const twigs = fullSpray ? [tip(-half - down.y, down.x, 1), tip(half + left.x, left.y, -1)] : []
  const stems = [
    tube(arc, t => stemRadius * (0.68 + 0.32 * (2 * t - 1) ** 2), channelFloor, options),
    ...twigs.map(path => tube(path, t => stemRadius * (0.14 + 0.66 * Math.sin(t * Math.PI * 0.74)), channelFloor, options)),
  ]
  const branch = mergeGeometries(stems)
  for (const part of stems) {
    part.dispose()
  }
  return branch
}

export default class GinkgoFrame extends PortraitFrame {
  override readonly description = 'A wire threads a channel of bottle-green lacquer between two gold rails. At each corner it sends out a spray of ginkgo leaves in beaten gold, their veins forking across the pleats to the cleft in each fan.'
  override readonly front = hingeZ + large.length * 0.52
  override readonly imageDepth = imageDepth
  override readonly reach = large.y + large.length
  override readonly tint = hsl.integer(83, 71, 69)
  override readonly title = 'Ginkgo spray'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const detail = frameDetail(budget)
    // On miniature works the side leaves would meet across the short rail. Keep the four outward-facing fans and the wire between them.
    const fullSpray = Math.min(width, height) >= 0.31
    const miters = corners(width / 2, height / 2, 0, 0)
    const [top, right, bottom, leftRail] = middles(width / 2, height / 2, 0, 0)
    return assembleFrame([
      ...sweepProfile(profile, width / 2, height / 2),
      [gold, place(wire(width / 2, detail, fullSpray), [top, bottom])],
      [gold, place(wire(height / 2, detail, fullSpray), [right, leftRail])],
      [gold, place(place(leaf(detail), fullSpray ? hinges : hinges.slice(0, 1)), miters)],
    ])
  }

  protected override createMaterials() {
    const depth = 0.00065
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.35,
      roughness: {
        burnished: 0.2,
        matte: 0.36,
      },
      relief: {
        depth,
        height: surface => carvingByPiece(surface, {
          members: () => float(depth / 2),
          ornaments: [[leafKind, footprint => {
            // Ginkgo has no midrib. Each vein forks, then its two daughters fork again nearer the margin.
            const v = surface.across
            const cell = surface.along.mul(11).add(v.mul(3.1).add(surface.along.mul(12)).sin().mul(0.085))
            const branch = cell.fract().sub(0.5).abs().sub(v.smoothstep(0.28, 0.62).mul(0.25)).abs()
            const twig = branch.sub(v.smoothstep(0.66, 0.99).mul(0.12)).abs()
            const vein = twig.mul(v.max(0.18)).smoothstep(0.065, 0.008)
            return legible(surface, vein.mul(0.65).add(0.25), 0.0028, footprint).mul(depth)
          }]],
          others: () => float(depth / 2),
        }),
      },
    }), new FramePaintMaterial({
      color: hsl.integer(162, 47, 23),
      clearcoat: 0.86,
      roughness: 0.34,
    })]
  }
}
