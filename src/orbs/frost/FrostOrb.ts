import type {OrbGlassOptions} from '../base/OrbGlassMaterial.ts'

import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import BlizzardOrbMaterial from './BlizzardOrbMaterial.ts'
import photo from './photo.jxl' with {distance: '1', format: 'jxl', maximumLong: '512'}

/** A snow globe in a blizzard: a great crystal of glowing ice and an ice cap set in the glass, which roll and tumble with it, and snowflakes whirling round the crystal under a faint aurora. It lets a winter storm sweep over a work, burying it in snow and hoarfrost, lays window rime over the result, and bursts a blizzard of snowflakes out of the portal as it flips out. */
export default class FrostOrb extends PromptOrb {
  readonly adjectives = [
    // weather
    ['snowbound', 'snow-covered', 'snowed-in'],
    ['blizzard-swept', 'storm-lashed', 'windswept'],
    ['frostbitten', 'frost-rimed', 'hoarfrosted'],
    ['ice-encrusted', 'icicle-hung', 'glazed in ice'],
    'snowdrifted',
    // cold
    ['frozen', 'deep-frozen'],
    ['glacial', 'arctic', 'polar'],
    ['bitterly cold', 'freezing'],
    // light
    ['crystalline', 'glittering'],
    ['moonlit', 'aurora-lit'],
    ['blue-white', 'icy blue'],
    // feeling
    'hushed',
    ['wintry', 'midwinter'],
    'desolate',
    ['magical', 'enchanted'],
  ]
  /** Its result takes branching window rime and granular ice that picks up on any snow already in the picture. */
  override readonly canvasMaterial = 'rime'
  readonly change = 'let a fierce winter storm sweep over it, covering it in snow, frost and ice, keeping the original subject recognizable, so that it becomes'
  readonly color = hsl.integer(224, 92, 79)
  /** Its traits are all of one winter, so a prompt asks for every one it names. */
  override readonly conjunction = 'and'
  override readonly effect = 'blizzard'
  readonly frame = ['glacier', 'frost'] as const
  readonly id = 'frost'
  readonly mood = 'frost'
  readonly photo = photo
  readonly premise = 'This picture is in a game – and the deepest winter has just descended on it in a howling blizzard.'
  readonly title = 'Frost Orb'

  createMaterial(options: OrbGlassOptions) {
    return new BlizzardOrbMaterial(options)
  }
}
