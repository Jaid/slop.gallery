import type {PlanePoint} from '../lib/ornaments.ts'

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {float} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, beadAndReel, carvingByPiece, legible, repeatPhase, ribbon} from '../lib/materials/carving.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet, tube} from '../lib/ornaments.ts'

const imageDepth = -0.068
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.06)
  .arc(0.01, -0.06, 0.4)
  .line(0.014, -0.061)
  .arc(0.024, -0.057, 0.13, {steps: 4})
  .line(0.029, -0.036)
  .arc(0.046, -0.036, 0.42)
  .line(0.047, -0.046)
  .line(0.107, -0.046)
  .arc(0.118, -0.043, 0.34, {steps: 6})
  .line(0.121, -0.053)
  .arc(0.132, -0.069, -0.17, {steps: 6})
  .line(0.132, frameBack)
  .line(-0.004, frameBack)
const atCorner = (x: number, y: number) => profile.heightAt(Math.max(x, y))
/** The three stems of the sheaf; each is a quadratic Bézier in the plane of the frame. */
const diagonal = [[0.051, 0.051], [0.079, 0.064], [0.103, 0.102]] as const
const horizontal = [[0.051, 0.051], [0, 0.091], [-0.128, 0.083]] as const
const vertical = horizontal.map(([x, y]): PlanePoint => [y, x])
/** The blade and its tangent, from the tied end to the tip of the ear. */
function stemAt([root, bend, tip]: ReadonlyArray<PlanePoint>, t: number) {
  const a = 1 - t
  const point = (i: 0 | 1) => a * a * root[i] + 2 * a * t * bend[i] + t * t * tip[i]
  const slope = (i: 0 | 1) => a * (bend[i] - root[i]) + t * (tip[i] - bend[i])
  return {
    x: point(0),
    y: point(1),
    angle: Math.atan2(slope(1), slope(0)),
  }
}
/** A little asymmetric, pointed grain in relief with a raised crease down its middle. */
function grain(cx: number, cy: number, angle: number, length: number, width: number, detail: number) {
  const columns = 8 * detail
  const rings = 3 * detail
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return sheet(columns, rings, (column, row) => {
    const phi = column / columns * Math.PI * 2
    const t = row / rings
    const along = Math.cos(phi) * t
    const across = Math.sin(phi) * t
    const u = along * length
    const v = across * width * (0.85 - 0.18 * along) + 0.22 * width * along ** 2
    const x = cx + u * cos - v * sin
    const y = cy + u * sin + v * cos
    const swell = 0.0075 * (1 - t ** 2) * (1 - 0.28 * Math.abs(across)) + 0.0009 * (1 - t)
    return [x, y, atCorner(x, y) + swell - 0.0011]
  }, {
    cavity: (_, row) => (row / rings) ** 2 * 1.12 - 0.64,
    pole: true,
    wrap: true,
  })
}
/** A spray of wheat tied over the top-right miter, with alternating kernels along each ear. */
function sheaf(detail: number) {
  const parts = [diagonal, horizontal, vertical].flatMap((stem, ear) => {
    const steps = 10 * detail
    const path = Array.from({length: steps + 1}, (_, index): PlanePoint => {
      const {x, y} = stemAt(stem, index / steps)
      return [x, y]
    })
    const stalk = tube(path, t => 0.0027 * (1 - 0.98 * t), atCorner, {sides: 3 * detail})
    const count = ear === 0 ? 8 : 10
    const kernels = Array.from({length: count}, (_, index) => {
      const t = 0.38 + index / (count - 1) * 0.57
      const side = index % 2 === 0 ? 1 : -1
      const {x, y, angle} = stemAt(stem, t)
      const taper = (1 - 0.53 * ((t - 0.38) / 0.62) ** 2) * (ear === 0 ? 1 : 1.09)
      const offset = 0.0066 * taper * side
      return grain(x - Math.sin(angle) * offset, y + Math.cos(angle) * offset, angle + side * 0.51, 0.013 * taper, 0.0053 * taper, detail)
    })
    return [stalk, ...kernels]
  })
  // Three turns of binding wire over the feet of the stalks.
  for (const offset of [-0.004, 0, 0.004]) {
    parts.push(tube([[0.04 + offset, 0.062 + offset], [0.052 + offset, 0.052 + offset], [0.062 + offset, 0.04 + offset]], t => 0.0023 * Math.sin(Math.PI * t), atCorner))
  }
  const geometry = mergeGeometries(parts)
  for (const part of parts) {
    part.dispose()
  }
  return geometry
}

export default class HarvestFrame extends PortraitFrame {
  override readonly description = 'Three ears of wheat fan out from a tied sheaf at each corner, their kernels carved in high relief. Amber gold leaf covers the stepped molding, with a twisted outer wire and a pale burnished ridge.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = '#dca051'
  override readonly title = 'Harvest gilt'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    return assembleFrame([
      ...sweepProfile(profile, x, y),
      [0, place(sheaf(frameDetail(budget)), corners(x, y, 0, 0))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      leafColor: [0.95, 0.53, 0.19],
      grime: 0.49,
      roughness: {
        burnished: 0.18,
        matte: 0.34,
      },
      relief: {
        depth: 0.0016,
        height: surface => carvingByPiece(surface, {
          members: footprint => {
            const lip = band(surface, -0.004, 0.01)
            const rim = band(surface, 0.107, 0.118)
            const pearls = legible(surface, beadAndReel(repeatPhase(surface, 0.023, 0.003), lip.t), 0.004, footprint).sub(0.5).mul(lip.inside)
            const twist = legible(surface, ribbon(repeatPhase(surface, 0.012, 0.1125), rim.t), 0.004, footprint).sub(0.5).mul(rim.inside)
            return pearls.add(twist).add(0.5).mul(0.0016)
          },
          others: () => float(0.0008),
        }),
      },
    })]
  }
}
