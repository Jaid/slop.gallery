import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintMarquetry, {blockSide, ribbonWidth} from './paintMarquetry.ts'

export default class MarquetryCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Straw marquetry: dyed ribbons of rye straw laid in three directions. Their satin highlights pick out tumbling blocks in the picture.'
  /** how strongly the ribbons show the direction of their cut */
  readonly luster = 0.9
  override readonly strength = 0.8
  override readonly title = 'Straw marquetry'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the half vector between the eye and the strongest lamp picks out the splints that flash gold across the grain',
      },
      {
        base: 'distance',
        description: `the flutes of the ribbons fade at ${fades(ribbonWidth, this.scale)}; the three fields of sheen can still be seen until the blocks themselves shrink away`,
      },
      {
        base: 'light',
        description: `rhombi with ${millimeters(blockSide * this.scale)} sides meet in threes; inside each the highlights stretch across parallel ribbons under satin shellac`,
      },
      {
        base: 'texture',
        description: 'each straw splint takes one dye color from the image, with a honey luster even in the dark dye and glue at the joins',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintMarquetry(material, surface, this)
  }
}
