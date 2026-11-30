import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintCrossStitch, {pitch} from './paintCrossStitch.ts'

export default class CrossStitchCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Wool cross-stitch: twisted strands cross on a tobacco-colored scrim, the rising stitch passing over the falling one. Each cross takes one color from the picture.'
  /** how high the wool stands off the backing */
  readonly loft = 1
  override readonly scale = 0.85
  override readonly strength = 0.95
  override readonly title = 'Wool cross-stitch'
  /** how distinctly the plies twist in the wool */
  readonly twist = 1

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the twist softens first, then at ${fades(pitch, this.scale)} the crosses settle to the area of wool and scrim they cover`,
      },
      {
        base: 'light',
        description: 'rounded wool stitches, raised over the scrim with a soft nap; the lower arm of each cross lies in the shadow of the upper',
      },
      {
        base: 'texture',
        description: `RGB averaged over each ${millimeters(this.scale * pitch)} square picks one dye for both arms of its stitch`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintCrossStitch(material, surface, this)
  }
}
