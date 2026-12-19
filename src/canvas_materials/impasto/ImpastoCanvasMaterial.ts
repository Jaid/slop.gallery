import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {texture, uniform} from 'three/tsl'
import {Vector2} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import knifeRelief from './knifeRelief.ts'
import paintImpasto from './paintImpasto.ts'

/** Thick oil laid on with a palette knife: overlapping ribbons of paint along the contours of the picture, with raised lips and combed ridges. */
export default class ImpastoCanvasMaterial extends LitCanvasMaterial {
  /** how high the paint stands, against what it was made with */
  readonly depth = 2
  override readonly description = 'Knife impasto: overlapping ribbons of oil paint laid on with a blunt knife along the picture’s contours, with raised lips and combed ridges.'
  /** how wet the thick paint still shines, 0 for matte and 1 for its full gloss */
  readonly gloss = 1
  override readonly strength = 0.3
  /** how large the knife’s strokes are, against what they were made with */
  readonly strokeSize = 0.5
  override readonly title = 'Knife impasto'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'slopes read across a relief texel up close and across a pixel from afar; the stroke relief is mipmapped',
      },
      {
        base: 'light',
        description: 'knife-stroke relief, glossy where the paint is thick, clearcoat',
      },
      {
        base: 'texture',
        description: 'luminance, baked once into strokes of up to 1600 texels/m that run along its contours and stand higher where it is light; its own slope adds relief; RGB lighter where the paint is thick',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>) {
    // Flat until the workers have laid the strokes, a fraction of a second later.
    const {relief, ready} = knifeRelief(surface.map, surface.size, this.strokeSize)
    material.addEventListener('dispose', () => relief.dispose())
    this.awaiting(material, ready)
    paintImpasto(material, surface, {
      load: at => texture(relief, at).r,
      texel: uniform(new Vector2(1 / relief.image.width, 1 / relief.image.height)),
    }, {
      depth: fields.of('depth'),
      gloss: fields.of('gloss'),
    })
  }
}
