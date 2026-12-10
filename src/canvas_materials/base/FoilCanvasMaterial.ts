import type {Influence} from '../lib/influence.ts'

import LitCanvasMaterial from './LitCanvasMaterial.ts'

/** A foil stock whose optical response follows the key light in whatever scene renders it, including detached portrait previews; it paints with the helpers of `lib/foil.ts`. */
export default abstract class FoilCanvasMaterial extends LitCanvasMaterial {
  /** how every foil answers the light */
  protected readonly keyLight: Influence = {
    base: 'light',
    description: 'the strongest lamp at the print is the key: its direction joins the view’s, and the foil fades as it grazes the print; slightly metallic under a clearcoat',
  }
}
