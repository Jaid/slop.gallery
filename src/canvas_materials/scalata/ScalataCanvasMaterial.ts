import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'
import paintScalata, {pitch} from './paintScalata.ts'

export default class ScalataCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Tabula scalata: a folded picture. Walk to one side and it is in color; walk to the other and it becomes a red-chalk study.'
  /** ridge height as a fraction of the fold pitch */
  readonly fold = 0.56
  override readonly strength = 0.96
  override readonly title = 'Tabula scalata'

  override get influences(): ReadonlyArray<Influence> {
    const angle = Math.round(Math.atan(0.5 / this.fold) * 180 / Math.PI)
    return [
      {
        base: 'angle',
        description: `past ${angle}° to the left only the chalk faces show, past ${angle}° to the right only the color faces; head-on both show equally`,
      },
      {
        base: 'distance',
        description: 'folds and hatching are integrated over the pixel; distant folds keep the mix visible from that side',
      },
      {
        base: 'light',
        description: `the two faces of each ${millimeters(pitch * this.scale)} pleat tilt oppositely in the light; satin color, matte chalk`,
      },
      {
        base: 'texture',
        description: 'RGB on the right faces; on the left, luminance sets the widths of two crossing sets of red-chalk strokes on buff paper',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintScalata(material, surface, this)
  }
}
