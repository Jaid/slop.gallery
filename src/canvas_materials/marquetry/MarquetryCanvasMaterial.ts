import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintMarquetry, {growthPitch, stripWidth} from './paintMarquetry.ts'

/** Herringbone veneer dyed with the picture, finished with rubbed oil. */
export default class MarquetryCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Marquetry: the picture is stained into herringbone veneer, with grain that turns at each joint and a rubbed-oil sheen.'
  override readonly strength = 0.82
  override readonly title = 'Herringbone marquetry'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `grain fades at ${fades(growthPitch, this.scale)}; filtered seams disappear once the strips are unresolved`,
      },
      {
        base: 'light',
        description: `${millimeters(stripWidth * this.scale)} wide strips have softly beveled joints and an oiled satin finish`,
      },
      {
        base: 'texture',
        description: 'RGB stains the veneer, with a little of the untreated wood’s color and grain showing through',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintMarquetry(material, surface, fields.of('scale'))
  }
}
