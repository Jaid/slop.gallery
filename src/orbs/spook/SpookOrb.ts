import type {OrbGlassOptions} from '../base/OrbGlassMaterial.ts'

import hsl from 'okhsl'

import RolledPromptOrb from '../base/RolledPromptOrb.ts'
import GhostsOrbMaterial from './GhostsOrbMaterial.ts'
import photo from './photo.jxl' with {distance: '1', format: 'jxl', maximumLong: '512'}

/** Blinking ghosts drifting through green mist. It lets something supernatural slip into a work, and its ghosts escape the portal as the result flips out. */
export default class SpookOrb extends RolledPromptOrb {
  readonly adjectives = [
    // presence
    'spooky',
    ['ghostly', 'spectral', 'phantasmal', 'wraithlike'],
    ['ethereal', 'otherworldly'],
    ['haunted', 'poltergeist-ridden'],
    'restless',
    'whispering',
    // atmosphere
    'misty',
    'shadowy',
    'glowing',
    ['mysterious', 'uncanny'],
    // magic
    ['enchanted', 'bewitched'],
    'cursed',
    ['occult', 'séance-like'],
    'possessed',
  ]
  override readonly canvasMaterial = ['ectoplasm', 'spirit-plate'] as const
  readonly change = 'add something supernatural that makes it'
  readonly color = hsl.integer(156, 89, 75)
  override readonly effect = 'ghosts'
  readonly frame = ['abyss', 'maelstrom', 'rift', 'seance'] as const
  readonly id = 'spook'
  readonly mood = 'spook'
  readonly photo = photo
  readonly premise = 'This picture is in a ghost story – something otherworldly has slipped into it.'
  readonly title = 'Spook Orb'

  createMaterial(options: OrbGlassOptions) {
    return new GhostsOrbMaterial(options)
  }
}
