import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import LitCanvasMaterial from '../base/LitCanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintLinseed, {bubbleRadius, wrinklePitch} from './paintLinseed.ts'

/** The Impasto Orb’s: a thick pour of linseed oil over the print, like the oil its strokes hang in, pooled deeper toward the bottom, with trapped air bubbles and a wrinkled skin where it dried first. */
export default class LinseedCanvasMaterial extends LitCanvasMaterial {
  /** how many air bubbles the oil trapped, from none at 0 to one in most places one could rise at 1 */
  readonly bubbles = 0.8
  override readonly description = 'Linseed pour: a thick, glassy pour of clear linseed oil, pooled deeper toward the bottom, with air bubbles trapped in it and a skin wrinkled where it dried first.'
  override readonly strength = 0.5
  /** how deep amber the oil tints the paint where it pooled thickest, from clear at 0 to dark honey at 1 */
  readonly tint: number = 0
  override readonly title = 'Linseed pour'
  /** how far the oil’s skin wrinkled as it dried, from smooth at 0 to deeply ridged at 1 */
  readonly wrinkling = 1

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `air bubbles up to ${millimeters(bubbleRadius * 2)} across fade out at ${fades(bubbleRadius, 1)}, the skin’s ridges ${millimeters(wrinklePitch)} apart at ${fades(wrinklePitch, 1)}`,
      },
      {
        base: 'light',
        description: 'a glossy oil clearcoat, rougher and ridged where its skin dried; bubbles are glassy domes that mirror the lamps round their rims and gather a caustic at their foot',
      },
      {
        base: 'texture',
        description: `RGB under ${this.tint ? 'honey-amber oil, deeper toward the bottom' : 'clear oil'}; bubbles show it shifted outward like lenses; luminance: the oil glows a little over light paint`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintLinseed(material, surface, {
      bubbles: this.bubbles,
      tint: this.tint,
      wrinkling: this.wrinkling,
    })
  }
}
