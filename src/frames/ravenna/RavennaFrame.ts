import hsl from 'okhsl'
import {walnut} from 'wood-materials/timbers.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {turned} from '../lib/ornaments.ts'
import GoldGlassMaterial, {field, roundelRadius} from './GoldGlassMaterial.ts'

const imageDepth = -0.063
const gold = 0
const mosaic = 1
const wood = 2
const seat = -0.04
/** The gold glass stands in a shallow camber between a sloping sight slip and two polished bindings. */
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.057)
  .arc(0.003, -0.057, 0.4, {steps: 5})
  .line(0.012, seat)
  .arc(field.from, seat, 0.45, {steps: 6})
  .arc(field.to, seat, 0.048, {
    material: mosaic,
    steps: 10,
  })
  .arc(0.12, seat, 0.48, {
    material: gold,
    steps: 6,
  })
  .line(0.122, -0.044)
  .arc(0.133, -0.044, 0.3, {steps: 6})
  .line(0.128, -0.059)
  .line(0.123, -0.061)
  .line(0.123, frameBack, {material: wood})
  .line(-0.004, frameBack)
const bezelTop = -0.032

export default class RavennaFrame extends PortraitFrame {
  override readonly description = 'Nine courses of Byzantine gold glass, set askew to catch the light. Lapis lozenges run along the rails; at each miter the tesserae turn in little circles to lay an eight-pointed gold star inside a burnished bezel.'
  override readonly front = Math.max(profile.front, bezelTop)
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(79, 69, 67)
  override readonly title = 'Ravenna gold glass'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const r = roundelRadius
    const bezel = turned([[r + 0.002, seat - 0.001], [r + 0.002, bezelTop - 0.002], [r + 0.0005, bezelTop], [r - 0.001, bezelTop], [r - 0.0025, bezelTop - 0.002], [r - 0.0025, seat - 0.001]], 40 * frameDetail(budget, 4))
    return assembleFrame([
      ...sweepProfile(profile, width / 2, height / 2),
      [gold, place(bezel, corners(width / 2, height / 2, field.middle, 0))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      roughness: {
        burnished: 0.18,
        matte: 0.34,
      },
    }), new GoldGlassMaterial, new FrameWoodMaterial({timber: walnut})]
  }
}
