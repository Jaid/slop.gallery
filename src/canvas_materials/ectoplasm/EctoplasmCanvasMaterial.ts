import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintEctoplasm, {billowSize, haloWidth, riseSpeed, scratchSpacing} from './paintEctoplasm.ts'

/** The Spook Orb’s: a spirit photograph on a silvered plate, whose image turns into a ghostly negative seen at a slant, while veils of ectoplasm rise over it and tarnish creeps in from its edges. */
export default class EctoplasmCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Spirit plate: a silvered daguerreotype whose image turns into a ghostly mint negative seen at a slant, veils of ectoplasm slowly rising over it and a halo of tarnish round its edges.'
  /** how far the image turns into its ghostly negative where the plate is seen at a slant, from not at all at 0 to wholly at 1 */
  readonly ghost = 1
  override readonly strength = 0.85
  override readonly title = 'Spirit plate'
  /** how thick the veils of ectoplasm drift over the plate, from none at 0 to a milky shroud at 1 */
  readonly veil = 0.75

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: `seen at a slant, the silver turns more mirror-like and the image turns into its mint negative, up to ${Math.round(this.ghost * 100)}%`,
      },
      {
        base: 'distance',
        description: `polishing scratches ${millimeters(scratchSpacing)} apart fade out at ${fades(scratchSpacing, 1)}`,
      },
      {
        base: 'time',
        description: `wisps of ectoplasm in billows about ${Math.round(billowSize * 100)}\u{202F}cm wide rise ${millimeters(riseSpeed)} a second and churn as they go`,
      },
      {
        base: 'light',
        description: `silvered plate, slightly metallic under a clearcoat; the veils are a rougher film with a silky sheen; a tarnish halo ${Math.round(haloWidth * 100)}\u{202F}cm wide round the edges shimmers in thin-film colors`,
      },
      {
        base: 'texture',
        description: 'RGB toned toward its gray head-on; luminance: its negative at a slant, darkened by the tarnish',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintEctoplasm(material, surface, {
      ghost: this.ghost,
      veil: this.veil,
    })
  }
}
