import hsl from 'okhsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band} from '../lib/materials/carving.ts'
import FrameWoodMaterial, {hinoki} from '../lib/materials/FrameWoodMaterial.ts'
import {triangles} from '../lib/ornaments.ts'
import {asanoha, lattice} from './asanoha.ts'

const imageDepth = -0.058
/** Plain stiles with a fine chamfer to catch the light; a deep rebate for the lattice, not a pattern on their face. */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.043)
  .line(-0.004, -0.042)
  .line(lattice.from - 0.001, -0.042)
  .line(lattice.from, -0.043)
  .line(lattice.from, lattice.floor)
  .line(lattice.to, lattice.floor)
  .line(lattice.to, -0.043)
  .line(lattice.to + 0.001, -0.042)
  .line(0.091, -0.042)
  .line(0.092, -0.043)
  .line(0.092, frameBack)
  .line(-0.005, frameBack)

/** The Antechamber’s: a hinoki frame set with a band of kumiko, slats fitted into the hemp-leaf pattern over a dark ground. */
export default class KumikoFrame extends PortraitFrame {
  override readonly description = 'A frame from a Japanese joiner: between plain stiles of pale hinoki, fine slats interlock without nails to form a row of hemp-leaf stars. Square rosettes turn the corners. The dark bed of the lattice shows through the open cells.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(84, 41, 79.6)
  override readonly title = 'Kumiko asanoha'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const moulding = sweepProfile(profile, width / 2, height / 2)
    const fixed = moulding.values().reduce((sum, part) => sum + triangles(part), 0)
    const slats = asanoha(width, height, fixed, frameDetail(budget) > 1)
    return assembleFrame([...moulding, ...slats.map(part => [0, part] as const)])
  }

  protected override createMaterials() {
    return [new FrameWoodMaterial({
      timber: hinoki,
      roughness: 0.6,
      grime: 0.2,
      // The ground is stained dark. The tops and cut edges of the slats are bare wood from the same material group.
      shade: surface => band(surface, lattice.from, lattice.to).inside.mul(surface.position.z.sub(lattice.floor).abs().smoothstep(0.002, 0)).mul(0.91).oneMinus(),
    })]
  }
}
