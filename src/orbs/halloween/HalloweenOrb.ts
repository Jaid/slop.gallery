import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import BatsOrbContents from './BatsOrbContents.ts'

/** Bats circling a harvest moon in orange haze. It dresses a work up for Halloween, festive rather than frightening, and its bats burst out of the portal as the result flips out. */
export default class HalloweenOrb extends PromptOrb {
  override readonly canvasMaterial = 'wax'
  readonly color = hsl.integer(49, 100, 68)
  readonly contents = new BatsOrbContents
  override readonly effect = 'bats'
  readonly frame = ['trickortreat'] as const
  readonly id = 'halloween'
  readonly mood = 'halloween'
  readonly title = 'Halloween Orb'
}
