import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintTrichrome, {dotPitch} from './paintTrichrome.ts'

/** Three transparent sheets of subtractive ink, registered head-on and separated by the optical path through their spacers at a slant. */
export default class TrichromeCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Trichrome register: cyan, magenta and yellow halftones on three clear sheets whose color fringes trade sides as the panel turns.'
  readonly gap = 2
  override readonly scale = 0.4
  readonly screen = 0.2
  override readonly strength = 0.7
  override readonly title = 'Trichrome register'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: `the cyan and yellow sheets slide apart, ${millimeters(this.gap * 0.012 * this.strength)} each at 45°; magenta stays`,
      },
      {
        base: 'distance',
        description: `halftone dots, ${millimeters(this.scale * dotPitch)} apart, fade into flat ink at ${fades(dotPitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'clearcoat over a satin print, no relief',
      },
      {
        base: 'texture',
        description: 'R, G and B, each a halftone on a sheet of its own',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintTrichrome(material, surface, {
      gap: fields.of('gap'),
      scale: fields.of('scale'),
      screen: fields.of('screen'),
      strength: fields.of('strength'),
    })
  }
}
