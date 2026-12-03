import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import FoilCanvasMaterial from '../base/FoilCanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'
import paintIntaglioRare, {inkSpan} from './paintIntaglioRare.ts'

/** Three engraved plates: the grooves follow level sets of the individual color channels, catching the light across the local slope. */
export default class IntaglioRareCanvasMaterial extends FoilCanvasMaterial {
  readonly cut = 0.2
  override readonly description = 'Intaglio rare: three foil cuts trace changes in red, green and blue, gathering around painted edges while even patches stay uncut.'
  readonly resist = 0.8
  override readonly scale = 0.4
  override readonly strength = 0.6
  override readonly title = 'Intaglio rare'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the half vector picks the grooves that glint by the way they face, and tints them',
      },
      {
        base: 'distance',
        description: `ink averaged over ${millimeters(this.scale * inkSpan)} or a pixel, whichever is wider; grooves fade where they crowd within a pixel`,
      },
      this.keyLight,
      {
        base: 'texture',
        description: 'R, G and B: each plate is cut along steps of its channel, little where that channel is dark',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintIntaglioRare(material, surface, {
      cut: fields.of('cut'),
      resist: fields.of('resist'),
      scale: fields.of('scale'),
    })
  }
}
