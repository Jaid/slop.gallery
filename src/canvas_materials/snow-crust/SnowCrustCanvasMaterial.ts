import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'
import paintSnowCrust, {crystalPitch, snowHeight} from './paintSnowCrust.ts'

/** The Frost Orb’s finish: the snow in the picture stands in relief, crusted with tiny mirrors of ice. The Christmas Orb’s blinking lights extend it. */
export default class SnowCrustCanvasMaterial extends LitCanvasMaterial {
  /** the share of possible crystal sites filled on the whitest snow, 0 to 1 */
  readonly density = 0.76
  override readonly description: string = 'A powdery relief of the snow in the print, with clear hexagonal ice plates that flash in the light. Dark and warmly colored ink stays matte.'
  /** how deep the snow is embossed, against its full height */
  readonly relief = 1
  override readonly strength = 0.7
  override readonly title: string = 'Snow crust'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `one ice plate at most per ${millimeters(this.scale * crystalPitch)} square; from afar groups of plates give one softer glint`,
      },
      {
        base: 'light',
        description: 'the snowbanks take raking light; the tilted face and beveled rim of each ice plate flash against matte powder',
      },
      {
        base: 'texture',
        description: `RGB on paper; pale and icy blue-green marks rise up to ${millimeters(this.scale * snowHeight * this.relief)} and grow the most crystals`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintSnowCrust(material, surface, {
      density: fields.of('density'),
      relief: fields.of('relief'),
      scale: fields.of('scale'),
    })
  }
}
