import PortalRing from './base/PortalRing.ts'
import {glowReach, shockwaveLifetime} from './lib/ringNodes.ts'

/** A shockwave like any other, which the portal’s glow draws by itself: thin and cooling as it widens on the beats of the images, white-hot and thick at the other moments, running out at a steady pace until it fades out at the edge of its glow. */
export default class ShockwaveRing extends PortalRing {
  /** It runs out at a steady pace by itself. */
  override readonly curve = 'linear'
  readonly description = 'The portal’s own shockwave, which runs out at a steady pace and fades out at the edge of its glow as it passes its end radius, dying away 0.65 s after it left the rim, as much later or sooner as its moment’s life has it, or dissolving into the air as the next one takes over: on the beats of the images thin and cooling to the swirl’s color as it widens, at the other moments white-hot and thicker, as bright as the moment hits.'
  readonly id = 'shockwave'
  /** as long as every shockwave lasts */
  readonly lifetime = shockwaveLifetime
  /** as far beyond the rim as it has faded out halfway at the edge of its glow, which runs from 70% of the glow’s reach to all of it, see `PortalCore`; it never comes to rest, but runs on through it */
  override readonly reach = glowReach * 0.85 - 1
  override readonly runsOn = true
  readonly title = 'Shockwave'

  glow(): undefined {
    // The glow draws it like every other shockwave.
  }

  /** It runs on at a steady pace, through its reach and beyond, until it has faded out. */
  override progress(age: number, speed: number) {
    return age * speed / this.reach
  }

  /** It runs out at a steady pace, through its reach in `duration` seconds. */
  override speedFor(duration: number) {
    return this.reach / duration
  }
}
