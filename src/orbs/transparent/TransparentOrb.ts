import type {OrbGlassOptions} from '../base/OrbGlassMaterial.ts'

import Orb from '../base/Orb.ts'
import ClearOrbMaterial from './ClearOrbMaterial.ts'

/**
 * A ball of clear crystal with nothing inside. It gives a work a clear glaze but adds no image, prompt or frame. No image model is asked: the same picture comes back with a neutral finish, framed by the room it arrives in.
 * It is for trying the fusion’s animation and for resetting a portrait’s finish and frame, and it is what a themed orb leaves of itself once a fusion emptied it of its scene.
 */
export default class TransparentOrb extends Orb {
  readonly canvasMaterial = 'clear-glaze'
  readonly id = 'transparent'
  readonly title = 'Transparent Orb'

  createMaterial(options: OrbGlassOptions) {
    return new ClearOrbMaterial(options)
  }
}

/** the one Transparent Orb, which every themed orb leaves of itself */
export const transparentOrb = new TransparentOrb
