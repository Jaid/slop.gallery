import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import EyeOrbContents from './EyeOrbContents.ts'

/** A bloodshot eye bleeding into its liquid. It corrupts a work into something disturbing, and as the result flips out, the portal spurts blood, eyes like its own open round it to stare or fleshy tendrils lash out of it, whichever the game rolled. */
export default class HorrorOrb extends PromptOrb {
  override readonly canvasMaterial = 'prism-sweep'
  readonly color = hsl.integer(27.6, 99, 38)
  readonly contents = new EyeOrbContents
  override readonly effect = ['blood', 'eyes', 'tendrils'] as const
  readonly frame = ['grip'] as const
  readonly id = 'horror'
  readonly mood = 'horror'
  readonly title = 'Horror Orb'
}
