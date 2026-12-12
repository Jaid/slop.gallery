import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import paintSpiritPlate from './paintSpiritPlate.ts'

export default class SpiritPlateCanvasMaterial extends LitCanvasMaterial {
  override readonly description = 'A spirit photograph on silvered glass. Step to one side and a second, phosphorescent exposure slips free of the first.'
  override readonly strength = 0.7
  override readonly title = 'Spirit plate'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the apparition slides behind the registered image by parallax through the glass',
      },
      {
        base: 'distance',
        description: 'the latent exposure is softened over 4 mm or a pixel, whichever is wider; fine silver grains fade',
      },
      {
        base: 'light',
        description: 'smoky, silvered glass catches the room’s lights over a phosphorescent deposit',
      },
      {
        base: 'texture',
        description: 'the latent exposure glows where its highlights slip out from behind darker ink',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintSpiritPlate(material, surface)
  }
}
