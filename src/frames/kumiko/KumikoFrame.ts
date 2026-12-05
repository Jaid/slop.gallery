import hsl from 'okhsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import FrameWoodMaterial, {hinoki} from '../lib/materials/FrameWoodMaterial.ts'
import {pairedRepeats, triangles} from '../lib/ornaments.ts'
import {lattice, latticeEndTriangles, latticeKey, latticeRail, latticeTrianglesPerPairRepeat} from './lattice.ts'

const imageDepth = -0.058
const wood = 0
const ground = 1
/** A rabbet holding the lattice between two stiles, with a dark backing showing through its openings. */
const profile = FrameProfile.from([-0.005, imageDepth], wood)
  .line(-0.005, -0.044)
  .line(-0.001, -0.039)
  .line(lattice.from - 0.003, -0.039)
  .line(lattice.from - 0.001, -0.041)
  .line(lattice.from - 0.001, lattice.floor, {material: ground})
  .line(lattice.to + 0.001, lattice.floor)
  .line(lattice.to + 0.001, -0.041, {material: wood})
  .line(lattice.to + 0.003, -0.039)
  .line(0.113, -0.039)
  .line(0.116, -0.042)
  .line(0.116, frameBack)
  .line(-0.005, frameBack)

/** A band of joined hinoki slats, with diagonal keys where the four rails meet. */
export default class KumikoFrame extends PortraitFrame {
  override readonly description = 'A frame from a Japanese joiner for the long way round: pale hinoki stiles holding a band of kumiko. Thin slats fit without nails into the asanoha hemp-leaf pattern, its six-pointed stars standing off a dark backing. Diagonal lattice keys join the four rails.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(84, 41, 79.6)
  override readonly title = 'Kumiko asanoha'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    const left = frameTriangleBudget - moulding.values().reduce((sum, part) => sum + triangles(part), 0) - latticeEndTriangles
    const [across, upright] = [width + 2 * lattice.from, height + 2 * lattice.from]
    const [columns, rows] = pairedRepeats(across, upright, 0.098, Math.floor(left / latticeTrianglesPerPairRepeat))
    const fine = frameDetail(budget) > 1
    const [top, right, bottom, leftSide] = middles(halfWidth, halfHeight, lattice.from, 0)
    return assembleFrame([
      ...moulding,
      [wood, place(latticeRail(across, columns, fine), [top, bottom])],
      [wood, place(latticeRail(upright, rows, fine), [right, leftSide])],
      [wood, place(latticeKey(fine), corners(halfWidth, halfHeight, (lattice.from + lattice.to) / 2, 0))],
    ])
  }

  protected override createMaterials() {
    return [new FrameWoodMaterial({
      timber: hinoki,
      roughness: 0.55,
      grime: 0.35,
    }), new FrameWoodMaterial({
      timber: hinoki,
      stain: hsl.integer(57, 34, 20),
      roughness: 0.87,
      grime: 0.5,
    })]
  }
}
