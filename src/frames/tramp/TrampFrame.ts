import hsl from 'okhsl'

import PortraitFrame, {frameBack, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import FrameWoodMaterial, {pine, walnut} from '../lib/materials/FrameWoodMaterial.ts'
import {pairedRepeats, triangles} from '../lib/ornaments.ts'
import {chippedStrip, endTriangles, trianglesPerRepeat} from './chips.ts'

const imageDepth = -0.089
const dark = 0
const light = 1
const base = -0.087
/** Four diminishing layers, alternating walnut and pine. Both arrises of each strip are cut by hand. */
const layers = [
  {
    from: 0.004,
    to: 0.106,
    z: -0.082,
  },
  {
    from: 0.017,
    to: 0.094,
    z: -0.07,
  },
  {
    from: 0.03,
    to: 0.082,
    z: -0.058,
  },
  {
    from: 0.042,
    to: 0.07,
    z: -0.046,
  },
] as const
const backing = FrameProfile.from([-0.005, imageDepth], dark)
  .line(-0.005, base)
  .line(layers[0].to, base)
  .line(layers[0].to, frameBack)
  .line(-0.005, frameBack)

/** The Lodge’s tramp art: a pyramid of cigar-box strips stacked in alternating woods and chip-carved with knife cuts. */
export default class TrampFrame extends PortraitFrame {
  override readonly description = 'Tramp art, whittled by the fire: strips of cigar-box wood stacked into a pyramid of four layers, alternating dark walnut and pale pine. A pocketknife cut a row of deep V notches along both edges of every strip, leaving a sliver of uncut wood at each miter.'
  override readonly front = layers.at(-1)!.z
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = backing.reach
  override readonly tint = hsl.integer(71, 45, 48)
  override readonly title = 'Tramp art'

  override createGeometry(width: number, height: number) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const moulding = sweepProfile(backing, halfWidth, halfHeight)
    const left = frameTriangleBudget - moulding.values().reduce((sum, part) => sum + triangles(part), 0) - 4 * layers.length * endTriangles
    const [horizontal, vertical] = pairedRepeats(width, height, 0.036, Math.floor(left / (2 * layers.length * trianglesPerRepeat)))
    const [top, right, bottom, leftSide] = middles(halfWidth, halfHeight, 0, 0)
    return assembleFrame([
      ...moulding,
      ...layers.flatMap((layer, tier) => {
        const floor = layers[tier - 1]?.z ?? base
        const material = tier % 2 === 0 ? dark : light
        return [
          [material, place(chippedStrip(halfWidth, layer, floor, horizontal, tier), [top, bottom])],
          [material, place(chippedStrip(halfHeight, layer, floor, vertical, tier), [right, leftSide])],
        ] as const
      }),
    ])
  }

  protected override createMaterials() {
    const materials = [
      new FrameWoodMaterial({
        timber: walnut,
        roughness: 0.74,
      }),
      new FrameWoodMaterial({
        timber: {
          ...pine,
          knots: 0,
        },
        roughness: 0.77,
        stain: hsl.integer(70, 55, 76),
      }),
    ]
    // Unfinished wood in the cuts should scatter the light, not flash like a polished bevel.
    for (const material of materials) {
      material.specularIntensity = 0.35
    }
    return materials
  }
}
