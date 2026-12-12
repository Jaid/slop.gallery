import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import paintWax from './paintWax.ts'

/** A thin coat of beeswax rubbed over the paint: a milky bloom over the dark parts, polished smoother where the cloth went over it most. */
export default class WaxCanvasMaterial extends LitCanvasMaterial {
  /** how milky the wax blooms over dark paint, against what it was made with */
  readonly bloom = 1
  override readonly description = 'Beeswax veil: a thin coat of wax with a milky bloom over the dark paint, polished smoother where the cloth went over it most.'
  /** how far the cloth polished the wax, 0 for none and 1 for a high polish */
  readonly polish = 0.5
  override readonly strength = 0.5
  override readonly title = 'Beeswax veil'
  protected override readonly weight = 0.49

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'light',
        description: 'rubbing relief under a clearcoat, both roughnesses following the rubbing',
      },
      {
        base: 'texture',
        description: 'luminance: the milky bloom gathers over dark paint',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintWax(material, surface, {
      bloom: fields.of('bloom'),
      polish: fields.of('polish'),
    })
  }
}
