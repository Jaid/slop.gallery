import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintMoire, {ribCount} from './paintMoire.ts'

/** Watered silk, moiré faille: fine ribs pressed into a watermark like wood grain, whose light and dark waves trade places as the light or the view moves. */
export default class MoireCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Watered silk: fine horizontal ribs pressed into a watermark like wood grain, whose light and dark waves trade places as the light moves.'
  override readonly scale = 0.8
  /** how strongly the silk catches grazing light */
  readonly sheen = 0.45
  override readonly strength = 0.02
  override readonly title = 'Watered silk'
  /** how strongly the watermark is pressed in, against what it was made with */
  readonly water = 1.2
  protected override readonly weight = 0.75

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `ribs, ${millimeters(this.scale / ribCount)} apart, fade out at ${fades(1 / ribCount, this.scale)}; the watermark stays`,
      },
      {
        base: 'light',
        description: 'ribs tilted up and down by the watermark, whose waves trade brightness as the lamp moves; silk sheen',
      },
      {
        base: 'texture',
        description: 'RGB, a little lighter and darker along the watermark',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintMoire(material, surface, {
      sheen: fields.of('sheen'),
      water: fields.of('water'),
    })
  }
}
