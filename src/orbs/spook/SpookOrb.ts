import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import GhostsOrbContents from './GhostsOrbContents.ts'

/** Blinking ghosts drifting through green mist. It lets ghosts haunt a work, which show themselves only to whoever sees it at a slant, and its own ghosts escape the portal as the result flips out. */
export default class SpookOrb extends PromptOrb {
  /** It shows the picture flat and reveals the ghosts of the ghost map seen at a slant. */
  override readonly canvasMaterial = 'haunted'
  readonly color = hsl.integer(156, 89, 75)
  readonly contents = new GhostsOrbContents
  override readonly effect = 'ghosts'
  readonly frame = ['conjuration'] as const
  readonly id = 'spook'
  /** The service paints the picture haunted without a ghost and then draws the ghosts it left out of the finished picture. */
  override readonly map = 'ghost'
  readonly mood = 'spook'
  readonly title = 'Spook Orb'
}
