import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import paintNacre from './paintNacre.ts'

/** Abalone shell under translucent ink: bands of nacre show through, sea green turning violet along their growth lines as the work turns. */
export default class NacreCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'Abalone ground: translucent ink over shell, whose growth bands turn from sea green to violet as the work turns.'
  /** how strongly the shell’s color shifts with the view, against what it was made with */
  readonly play = 1
  override readonly scale = 0.5
  /** how much of the shell shows through the ink, against what it was made with */
  readonly shell = 1
  override readonly strength = 0.1
  override readonly title = 'Abalone ground'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the view’s direction turns the shell’s colors along its growth bands, sea green to violet',
      },
      {
        base: 'light',
        description: 'growth-band relief, slightly metallic, clearcoat and thin-film iridescence',
      },
      {
        base: 'texture',
        description: 'luminance: the shell shows most through dark ink',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    paintNacre(material, surface, {
      play: fields.of('play'),
      shell: fields.of('shell'),
    })
  }
}
