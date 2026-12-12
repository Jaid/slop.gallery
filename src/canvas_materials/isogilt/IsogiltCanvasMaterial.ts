import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import paintIsogilt from './paintIsogilt.ts'

/** Raised brass foil tracing lines of equal brightness in the print. */
export default class IsogiltCanvasMaterial extends LitCanvasMaterial {
  readonly bands = 10
  readonly burnish = 0.7
  override readonly description = 'Isogilt: raised brass foil follows the picture’s brightness contours while areas of even tone stay clear.'
  override readonly strength = 0.8
  override readonly title = 'Isogilt'
  readonly width = 0.2

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'tone averaged over 4 mm or two pixels, whichever is wider; contours fade where they crowd within a pixel',
      },
      {
        base: 'light',
        description: 'raised, burnished brass foil',
      },
      {
        base: 'texture',
        description: 'luminance over 4 mm: contours of equal tone, the foil as wide in meters wherever it runs, none where the tone is even',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintIsogilt(material, surface, {
      bands: fields.of('bands'),
      burnish: fields.of('burnish'),
      width: fields.of('width'),
    })
  }
}
