import {christmasColors} from '#src/lib/materials/christmasColors.ts'

import PromptOrb from '../base/PromptOrb.ts'
import FirTreeOrbContents from './FirTreeOrbContents.ts'

/** Christmas Eve in a glass bauble: a little fir tree in the snow, wound with fairy lights, hung with baubles and crowned with a golden star, presents under it and snow drifting down round it. It dresses a work up for Christmas with fairy lights that blink on it, and a string of fairy lights winds itself up into a tree round the portal to “Jingle Bells” as the result flips out. */
export default class ChristmasOrb extends PromptOrb {
  /** Its result’s fairy lights blink over the Frost Orb’s snow crust, from the light map the service draws of the picture. */
  override readonly canvasMaterial = 'blinking'
  readonly color = christmasColors.red
  readonly contents = new FirTreeOrbContents
  override readonly effect = 'lights'
  readonly frame = ['evergreen', 'pullover', 'peppermint', 'lebkuchen', 'cookieplate'] as const
  readonly id = 'christmas'
  /** The service paints the picture decorated with Christmas bulbs, every one switched off, and then draws a light map of them, which the `blinking` canvas material switches on. */
  override readonly map = 'light'
  readonly mood = 'christmas'
  readonly title = 'Christmas Orb'
}
