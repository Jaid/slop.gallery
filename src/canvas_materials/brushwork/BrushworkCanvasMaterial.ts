import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintBrushwork, {bristleSpacing, ridgeSpan, strokePitch, threadSpacing} from './paintBrushwork.ts'

/** The Paint Orb’s: the picture repainted in short strokes of a bristle brush, each laid along its contours in the color where it starts, ridged at its sides and grooved by the bristles, with the thin underpainting between. */
export default class BrushworkCanvasMaterial extends CanvasMaterial {
  /** how much each stroke carries one color of its own, the picture’s where it starts, from the picture as it is at 0 to strokes of one color each at 1 */
  readonly dabbing = 0.45
  /** how high the paint stands, against what it was made with */
  readonly depth = 1
  override readonly description = 'Bristle brushwork: the picture repainted in short oil strokes laid along its contours, each in the color where it starts, ridged at its sides, grooved by the bristles and breaking up where the brush ran dry.'
  override readonly strength = 0.75
  override readonly title = 'Bristle brushwork'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `two strokes start in every ${millimeters(strokePitch)} square, drawn antialiased by the pixel; bristle grooves ${millimeters(bristleSpacing)} apart fade out at ${fades(bristleSpacing, 1)}, where the dry tails settle into a softer edge, the strokes’ ridges at ${fades(ridgeSpan, 1)}, the canvas threads at ${fades(threadSpacing, 1)}`,
      },
      {
        base: 'light',
        description: 'oil strokes ridged at their sides and grooved by the bristles, all with exact slopes, glossier where the brush was loaded, under a faint clearcoat; the matte, thin underpainting on the canvas between',
      },
      {
        base: 'texture',
        description: `RGB, and each stroke carries the color where it starts, ${Math.round(this.dabbing * 100)}% of it; luminance: its slope round each stroke’s start turns the stroke along the picture’s contours`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintBrushwork(material, surface, {
      dabbing: this.dabbing,
      depth: this.depth,
    })
  }
}
