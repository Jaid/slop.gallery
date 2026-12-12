import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades} from '../lib/influence.ts'
import paintBaryta, {pebbleSize} from './paintBaryta.ts'

/** Satin baryta photographic paper: the print keeps its colors under a finely pebbled satin surface, over which a soft silver glint breaks, most of all in the dark ink. */
export default class BarytaCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Satin baryta: a photographic print under a finely pebbled satin surface with a soft silver glint in its dark ink.'
  /** how strongly the silver glints, against what it was made with */
  readonly glint = 1
  /** how deep the satin’s pebbling is, against what it was made with */
  readonly pebble = 1
  override readonly scale = 0.5
  override readonly strength = 0.5
  override readonly title = 'Satin baryta'
  protected override readonly weight = 0.55

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `pebbling fades out at ${fades(pebbleSize, this.scale)}`,
      },
      {
        base: 'light',
        description: 'pebbled relief under a satin clearcoat, silver sheen, slightly metallic in dark ink',
      },
      {
        base: 'texture',
        description: 'luminance: the darker the ink, the more metallic',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintBaryta(material, surface, {
      glint: fields.of('glint'),
      pebble: fields.of('pebble'),
    })
  }
}
