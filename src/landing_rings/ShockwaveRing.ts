import LandingRing from './base/LandingRing.ts'

/** A shockwave like any other, which the portal’s glow draws by itself: like each beat’s, only white-hot, thicker and far brighter. */
export default class ShockwaveRing extends LandingRing {
  readonly description = 'A shockwave like each beat’s, only white-hot, thicker and far brighter, which runs out at the shockwave speed and dies away 0.65 s after it left the rim, as far out as the glow reaches.'
  readonly id = 'shockwave'
  /** as long as every shockwave lasts */
  readonly lifetime = 0.65
  readonly title = 'Shockwave'

  glow(): undefined {
    // The glow draws it like every other shockwave.
  }
}
