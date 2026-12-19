import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import BlizzardOrbContents from './BlizzardOrbContents.ts'

/** A snow globe in a blizzard: a great crystal of glowing ice and an ice cap set in the glass, which roll and tumble with it, and snowflakes whirling round the crystal under a faint aurora. It covers a work in snow and hoarfrost and raises the snow into a glittering crust. A blizzard of snowflakes bursts out of the portal as the result flips out. */
export default class FrostOrb extends PromptOrb {
  /** The snow in its result catches the lamps on tiny plates of ice. */
  override readonly canvasMaterial = 'snow-crust'
  readonly color = hsl.integer(224, 92, 79)
  readonly contents = new BlizzardOrbContents
  override readonly effect = 'blizzard'
  readonly frame = ['rowan'] as const
  readonly id = 'frost'
  readonly mood = 'frost'
  readonly title = 'Frost Orb'
}
