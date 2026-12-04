import type {OrbGlassOptions} from '../base/OrbGlassMaterial.ts'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'

import PromptOrb from '../base/PromptOrb.ts'
import FirTreeOrbMaterial from './FirTreeOrbMaterial.ts'
import photo from './photo.jxl' with {distance: '1', format: 'jxl', maximumLong: '512'}

/** Christmas Eve in a glass bauble: a little fir tree in the snow, wound with fairy lights, hung with baubles and crowned with a golden star, presents under it and snow drifting down round it. It dresses a work up for Christmas, warm and festive, puts it on gold foil, and gingerbread dancers burst out of the portal, land in two wings round where the result comes down and dance a jig to a music box as the result flips out, before they crumble. */
export default class ChristmasOrb extends PromptOrb {
  readonly adjectives = [
    // mood
    ['festive', 'merry'],
    ['cozy', 'heartwarming'],
    ['joyful', 'jolly'],
    'nostalgic',
    // light
    ['candlelit', 'fairy-lit'],
    'twinkling',
    ['glowing', 'warmly lit'],
    // season
    ['snowy', 'snow-dusted'],
    'wintry',
    // decoration
    ['garlanded', 'wreathed in evergreen'],
    ['tinsel-strewn', 'glittering'],
    'bauble-hung',
    ['ribbon-tied', 'gift-wrapped'],
    'mistletoe-hung',
    // feeling
    ['magical', 'enchanted'],
  ]
  /** Its result is stamped in gold foil, like a Christmas card. */
  override readonly canvasMaterial = 'isogilt'
  readonly change = 'decorate it for Christmas, keeping the original subject recognizable, so that it becomes'
  readonly color = christmasColors.red
  /** Its traits are all of one Christmas, so a prompt asks for every one it names. */
  override readonly conjunction = 'and'
  override readonly effect = 'gingerbread'
  readonly frame = ['garland', 'velvet'] as const
  readonly id = 'christmas'
  readonly mood = 'christmas'
  readonly photo = photo
  readonly premise = 'This picture is in a game – and it is Christmas Eve, so it gets dressed up for the holidays.'
  readonly title = 'Christmas Orb'

  createMaterial(options: OrbGlassOptions) {
    return new FirTreeOrbMaterial(options)
  }
}
