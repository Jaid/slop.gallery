import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades} from '../lib/influence.ts'
import paintVerdigris, {gritPitch} from './paintVerdigris.ts'

/** A copper image bitten into relief, with matte, blue-green corrosion caught in the low places. */
export default class VerdigrisCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Verdigris copper: the highlights stay burnished while the etched recesses collect mottled turquoise salts and dark oxide.'
  override readonly strength = 0.83
  override readonly title = 'Verdigris copper'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `fine pitting fades at ${fades(gritPitch, this.scale)}; the wash of corrosion stays`,
      },
      {
        base: 'light',
        description: 'polished copper reflects the room; powdery oxide is rough and mostly diffuse',
      },
      {
        base: 'texture',
        description: 'luminance controls the depth of the bite and how much copper stays exposed; the oxide blooms unevenly across the darker tones',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintVerdigris(material, surface, fields.of('scale'))
  }
}
