import hsl from 'okhsl'
import {float} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band} from '../lib/materials/carving.ts'
import FrameWoodMaterial, {hinoki} from '../lib/materials/FrameWoodMaterial.ts'
import {cornerBlock, fretwork, slatDepth} from './asanoha.ts'

const imageDepth = -0.058
/** the band of lattice, set into a shallow recess */
const lattice = {
  from: 0.016,
  to: 0.076,
  z: -0.045,
}
/** a plain hinoki stile round the work, the latticed band a little lower, and a plain hinoki stile at its outside, all with crisp square arrises */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.042)
  .line(lattice.from, -0.042)
  .line(lattice.from, lattice.z - slatDepth)
  .line(lattice.to, lattice.z - slatDepth)
  .line(lattice.to, -0.042)
  .line(0.092, -0.042)
  .line(0.092, frameBack)
  .line(-0.005, frameBack)
/** The Corridor’s: a hinoki frame set with a band of kumiko, slats fitted into the hemp-leaf pattern over a dark ground. */
export default class KumikoFrame extends PortraitFrame {
  override readonly description = 'A frame from a Japanese joiner for the long way round: plain stiles of pale hinoki with crisp square arrises, between them a recessed band of kumiko, thin slats fitted without nails into the asanoha hemp-leaf pattern of six-pointed stars, over a dark ground that shows through the gaps.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(84, 41, 79.6)
  override readonly title = 'Kumiko asanoha'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const fine = frameDetail(budget) > 1
    const moulding = sweepProfile(profile, width / 2, height / 2)
    const depth = lattice.to - lattice.from
    const lengths = [width, height].map(side => side + 2 * lattice.from)
    const rails = middles(width / 2, height / 2, lattice.from, lattice.z)
    // 12 triangles per triangular opening; 12 openings per corner and at most six per bay. Both pairs of opposite rails share one pitch, capped by the ordinary budget in every mode.
    const left = frameTriangleBudget - moulding.get(0)!.getAttribute('position').count / 3 - 4 * 12 * 12
    const pairs = Math.floor(left / (2 * 6 * 12))
    const pitch = Math.max(2 * depth / Math.sqrt(3), (lengths[0] + lengths[1]) / (pairs - 1))
    return assembleFrame([
      ...moulding,
      ...lengths.map((length, i) => [0, place(fretwork(length, depth, Math.max(1, Math.round(length / pitch)), fine), [rails[i], rails[i + 2]])] as const),
      [0, place(cornerBlock(depth, fine), corners(width / 2, height / 2, lattice.from, lattice.z))],
    ])
  }

  protected override createMaterials() {
    return [
      new FrameWoodMaterial({
        timber: hinoki,
        roughness: 0.6,
        grime: 0.2,
        // A stained bed below the cutouts; the slats and their reveals are pale, unfinished hinoki.
        shade: surface => float(1).sub(band(surface, lattice.from, lattice.to).inside.mul(0.88)),
      }),
    ]
  }
}
