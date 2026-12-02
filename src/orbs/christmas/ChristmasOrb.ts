import type {OrbGlassOptions} from '../base/OrbGlassMaterial.ts'

import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import photo from './photo.jxl' with {distance: '1', format: 'jxl', maximumLong: '512'}
import ReflectorOrbMaterial from './ReflectorOrbMaterial.ts'

/** A silvered Christmas ornament turns inside clear glass. Its fusion makes a Christmas card of the original work. */
export default class ChristmasOrb extends PromptOrb {
  readonly adjectives = [
    ['candlelit', 'lit by tiny golden lights'],
    ['holly-trimmed', 'wreathed in fir'],
    'ribbon-tied',
    ['gilded', 'flecked with gold leaf'],
    ['star-spangled', 'hung with glass stars'],
    'bright with red berries',
    'festooned with baubles',
    ['hand-decorated', 'lovingly ornamented'],
    'warmhearted',
    ['joyful', 'merry'],
  ]
  override readonly canvasMaterial = 'isogilt'
  readonly change = 'turn it into a Christmas card, keeping its subject and composition recognizable. Make it'
  readonly color = hsl.integer(17, 91, 60)
  override readonly conjunction = 'and'
  override readonly effect = 'star-tree'
  readonly frame = 'ravenna'
  readonly id = 'christmas'
  readonly mood = 'christmas'
  readonly photo = photo
  readonly premise = 'It is Christmas Eve in this picture. The decorations belong to its own world.'
  readonly title = 'Christmas Orb'

  createMaterial(options: OrbGlassOptions) {
    return new ReflectorOrbMaterial(options)
  }
}
