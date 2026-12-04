import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintFirn, {crystalPitch, patchSpan, powderPitch} from './paintFirn.ts'

/** The Frost Orb’s: firn settled over the print where the picture itself is bright and cold, hexagonal ice crystals glittering over its depicted snow, and a clear ice glaze frozen over the picture’s blue shadows. */
export default class FirnCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Firn: granular snow settled where the picture itself is bright and cold, its hexagonal crystals glittering over the depicted snow, with a clear ice glaze frozen over the picture’s blue shadows.'
  /** how much of a clear ice glaze froze over the blue ink the snow left bare, from none at 0 to a sheet of ice at 1 */
  readonly glaze = 0.38
  /** how many of the places a crystal could lie hold one where the picture is snowiest, from none at 0 to all at 1 */
  readonly glitter = 0.85
  /** how powdery the snow lying on the bright, cold parts of the picture is, from a bare print at 0 to deep powder at 1 */
  readonly powder = 0.8
  override readonly strength = 0.72
  override readonly title = 'Firn'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `crystals, ${millimeters(this.scale * crystalPitch)} apart, flash one by one while they span a couple of pixels; from afar each flash is one crystal standing for all it covers, a little rougher; the powder’s grains, ${millimeters(this.scale * powderPitch)} apart, fade out at ${fades(powderPitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'each crystal is an ice facet at a tilt of its own that flashes where it mirrors a lamp or the room into the eye; the powder is rough with a snowy sheen, and patches of clear glaze shine over the blue ink it leaves bare',
      },
      {
        base: 'texture',
        description: `RGB cooled under the snow and the glaze, a little milky under a crystal; its brightness, pallor and blue over red over ${millimeters(patchSpan)} mark where the picture’s own snow lies, which gathers the powder and most of the crystals`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintFirn(material, surface, {
      glaze: this.glaze,
      glitter: this.glitter,
      powder: this.powder,
      scale: this.scale,
    })
  }
}
