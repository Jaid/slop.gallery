import PortalRing from './base/PortalRing.ts'
import {shockwaveLifetime} from './lib/ringNodes.ts'

/** A shockwave like any other, which the portal’s glow draws by itself: thin and cooling as it widens on the beats of the images, white-hot and thick at the other moments. */
export default class ShockwaveRing extends PortalRing {
  readonly description = 'The portal’s own shockwave, which runs out at the shockwave speed and dies away 0.65 s after it left the rim, as much later or sooner as its moment’s life has it, or dissolves into the air as the next one takes over, as far out as the glow reaches: on the beats of the images thin and cooling to the swirl’s color as it widens, at the other moments white-hot and thicker, as bright as the moment hits.'
  readonly id = 'shockwave'
  /** as long as every shockwave lasts */
  readonly lifetime = shockwaveLifetime
  readonly title = 'Shockwave'

  glow(): undefined {
    // The glow draws it like every other shockwave.
  }
}
