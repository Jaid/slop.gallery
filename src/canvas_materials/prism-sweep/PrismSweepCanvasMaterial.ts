import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import FoilCanvasMaterial from '../base/FoilCanvasMaterial.ts'
import paintPrismSweep from './paintPrismSweep.ts'

/** Three gratings exposed through the separations: an ink’s density determines where in the sweep its color catches. */
export default class PrismSweepCanvasMaterial extends FoilCanvasMaterial {
  override readonly description = 'Prism sweep: red, green and blue expose their own diffraction gratings, so different parts of the print flash at different angles.'
  readonly dispersion = 0.9
  override readonly scale = 2
  override readonly strength = 0.5
  override readonly title = 'Prism sweep'
  readonly width = 0.5

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the half vector between the view and the key light rakes each sweep across the print and shifts its hue',
      },
      {
        base: 'distance',
        description: 'ink averaged over 5 mm or a pixel, whichever is wider',
      },
      this.keyLight,
      {
        base: 'texture',
        description: 'R, G and B: each channel’s density sets where in the sweep its color catches',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintPrismSweep(material, surface, {
      dispersion: fields.of('dispersion'),
      width: fields.of('width'),
    })
  }
}
