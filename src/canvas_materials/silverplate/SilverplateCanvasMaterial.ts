import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades} from '../lib/influence.ts'
import paintSilverplate, {grainSize} from './paintSilverplate.ts'

/** A daguerreotype’s pale grains scatter light while its bare silver reflects a dark field head-on and a bright one at a slant. */
export default class SilverplateCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Silver looking glass: a silver plate whose photographic shadows brighten as the viewer turns away from its normal.'
  readonly grain = 1
  readonly polish = 0.5
  readonly reversal = 0.5
  override readonly strength = 0.2
  override readonly title = 'Silver looking glass'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'turning sideways, 10–41° off the normal, brightens the bare silver and dims the grains: the tone reversal; tilting up or down does nothing',
      },
      {
        base: 'distance',
        description: `grain fades out at ${fades(grainSize, this.scale)}`,
      },
      {
        base: 'light',
        description: 'grain relief on the pale deposit; bare silver partly metallic and polished',
      },
      {
        base: 'texture',
        description: 'luminance: pale deposit where light, bare silver where dark; the image’s colors don’t show',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintSilverplate(material, surface, {
      grain: fields.of('grain'),
      polish: fields.of('polish'),
      reversal: fields.of('reversal'),
    })
  }
}
