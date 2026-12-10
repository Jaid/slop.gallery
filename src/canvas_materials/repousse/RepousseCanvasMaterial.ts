import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintRepousse, {chaseSpan, hammerPitch} from './paintRepousse.ts'

export default class RepousseCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Repoussé copper: the picture beaten up from the back of a sheet of copper, its high parts polished bright and blue-green patina left in the hollows.'
  /** how deep the individual hammer marks are */
  readonly hammer = 1
  /** how far the patina reaches up the relief */
  readonly patina = 0.8
  override readonly strength = 0.91
  override readonly title = 'Repoussé copper'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `hammer marks merge at ${fades(hammerPitch, this.scale)}; the chasing reads at least a pixel’s worth of the image`,
      },
      {
        base: 'light',
        description: `dished hammer marks about ${millimeters(hammerPitch * this.scale)} apart break up the copper’s reflections; the patina is rough and dull`,
      },
      {
        base: 'texture',
        description: `luminance raises the bright parts of the copper, chased over ${millimeters(chaseSpan * this.scale)}; the low parts tarnish first`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintRepousse(material, surface, {
      scale: fields.of('scale'),
      hammer: fields.of('hammer'),
      patina: fields.of('patina'),
    })
  }
}
