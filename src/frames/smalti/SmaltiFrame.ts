import hsl from 'okhsl'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'
import {walnut} from 'wood-materials/timbers.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {turned} from '../lib/ornaments.ts'
import SmaltiMaterial from './SmaltiMaterial.ts'

const imageDepth = -0.068
const [inner, outer] = [0.018, 0.106]
const mosaic = 1
const wood = 2
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.059)
  .arc(0.006, -0.059, 0.45)
  .ogee(0.012, -0.039, {steps: 6})
  .arc(inner, -0.037, 0.35)
  .arc(outer, -0.026, 0.13, {
    material: mosaic,
    steps: 14,
  })
  .arc(0.12, -0.026, 0.47, {material: 0})
  .line(0.123, -0.036)
  .arc(0.132, -0.061, -0.18)
  .line(0.132, frameBack, {material: wood})
  .line(-0.005, frameBack)
const at = (inner + outer) / 2
const seat = profile.heightAt(at) - 0.003
/** A folded eight-point star, each ray two triangular facets, with the four cardinal rays longer. */
function star() {
  const points = Array.from({length: 16}, (_, i) => {
    const angle = i * Math.PI / 8
    const radius = i % 2 ? 0.006 : (i % 4 ? 0.012 : 0.018)
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0.0055]
  })
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(points.flatMap((p, i) => [...p, ...points[(i + 1) % 16], 0, 0, 0.014]), 3))
  return ornament(geometry)
}

export default class SmaltiFrame extends PortraitFrame {
  override readonly description = 'A cushion of gold smalti laid in overlapping fans, each tessera tipped by hand. Peacock-blue glass marks the hearts and a line of pale gold follows each scallop. Four folded stars pin the mosaic at the miters.'
  override readonly front = Math.max(profile.front, seat + 0.014)
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(85, 70, 68)
  override readonly title = 'Ravenna gold smalti'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const spots = corners(width / 2, height / 2, at, seat)
    const coin = turned([[0.0235, -0.002], [0.0235, 0.003], [0.0218, 0.0068], [0.0201, 0.0073], [0.0188, 0.0058], [0, 0.0058]], 32 * frameDetail(budget, 4))
    return assembleFrame([
      ...sweepProfile(profile, width / 2, height / 2),
      [0, place(coin, spots)],
      [0, place(star(), spots)],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      roughness: {
        burnished: 0.2,
        matte: 0.35,
      },
    }), new SmaltiMaterial(inner, outer), new FrameWoodMaterial({timber: walnut})]
  }
}
