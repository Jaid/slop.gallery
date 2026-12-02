import type {OrbGlassOptions} from '../base/OrbGlassMaterial.ts'

import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import BatsOrbMaterial from './BatsOrbMaterial.ts'
import photo from './photo.jxl' with {distance: '1', format: 'jxl', maximumLong: '512'}

/** Bats circling a harvest moon in orange haze. It dresses a work up for Halloween, festive rather than frightening, and its bats burst out of the portal as the result flips out. */
export default class HalloweenOrb extends PromptOrb {
  readonly adjectives = [
    // mood
    ['festive', 'party-ready'],
    ['cheerful', 'playful'],
    'cozy',
    ['whimsical', 'spooky-cute'],
    'mischievous',
    // season
    ['autumnal', 'harvest-themed'],
    'orange-and-black',
    // light
    ['candlelit', 'lantern-lit'],
    'moonlit',
    'misty',
    // decoration
    'cobwebbed',
    'pumpkin-filled',
    'bat-garlanded',
    'candy-strewn',
    // costumes
    ['costumed', 'trick-or-treat-ready'],
    'witchy',
  ]
  /** Its result is hung with dewy cobwebs under candle-warm lacquer. */
  override readonly canvasMaterial = 'cobweb'
  readonly change = 'add casual Halloween decoration that makes it'
  readonly color = hsl.integer(49, 100, 68)
  override readonly effect = 'bats'
  readonly frame = ['lantern', 'ossuary'] as const
  readonly id = 'halloween'
  readonly mood = 'halloween'
  readonly photo = photo
  readonly premise = 'This picture is in a game – and tonight is Halloween, so it gets dressed up for the holiday.'
  readonly title = 'Halloween Orb'

  createMaterial(options: OrbGlassOptions) {
    return new BatsOrbMaterial(options)
  }
}
