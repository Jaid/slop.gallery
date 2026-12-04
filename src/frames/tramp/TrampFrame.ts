import hsl from 'okhsl'

import PortraitFrame from '../base/PortraitFrame.ts'
import FrameWoodMaterial, {pine, walnut} from '../lib/materials/FrameWoodMaterial.ts'
import {carvedStack, imageDepth, profile} from './chipCarving.ts'

/** The Lodge’s: tramp art, a pyramid of cigar-box strips stacked in alternating woods, every edge chip-carved with notches. */
export default class TrampFrame extends PortraitFrame {
  override readonly description = 'Tramp art, whittled by the fire: strips of cigar-box wood stacked into a pyramid of four layers, alternating dark walnut and pale pine, every edge of every layer chip-carved with V notches by a pocketknife, so the whole frame bristles like a pinecone.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(71, 45, 48)
  override readonly title = 'Tramp art'

  override createGeometry(width: number, height: number) {
    return carvedStack(width / 2, height / 2)
  }

  protected override createMaterials() {
    return [
      new FrameWoodMaterial({
        timber: walnut,
        gloss: 0.2,
        roughness: 0.55,
      }),
      new FrameWoodMaterial({
        timber: {
          ...pine,
          knots: 0,
        },
        gloss: 0.2,
        roughness: 0.55,
        stain: hsl.integer(70, 55, 76),
      }),
    ]
  }
}
