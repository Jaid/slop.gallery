import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'
import paintCyanotype, {margin} from './paintCyanotype.ts'

export default class CyanotypeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Cyanotype: a contact print in Prussian blue on warm cotton paper. At the edges you can see where the brush laid down the sensitizer.'
  /** the density of blue in the deepest exposure */
  readonly exposure = 1
  override readonly strength = 1
  override readonly title = 'Brushed cyanotype'
  /** how strongly the paper’s tooth breaks up the pigment */
  readonly tooth = 1

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the brush tips and cotton tooth soften into an even coat as they shrink below a pixel',
      },
      {
        base: 'light',
        description: 'a matte, faintly raised cotton surface, with no gloss to the blue',
      },
      {
        base: 'texture',
        description: `luminance controls the exposure, from bare warm paper to Prussian blue; the brush stops about ${millimeters(this.scale * margin)} from the edges, less on tiny prints`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintCyanotype(material, surface, this)
  }
}
