import hsl from 'okhsl'

import Mood from '../base/Mood.ts'
import ChristmasAmbience from './ChristmasAmbience.ts'

/** Evergreen shadows under candlelit lamps; the music box can be heard while the orb is held. */
export default class ChristmasMood extends Mood {
  override readonly ambience = ChristmasAmbience
  override readonly fill = {
    color: hsl.integer(164, 44, 87),
    gain: 0.92,
  }
  override readonly grade = {
    shadow: hsl.integer(167, 50, 9),
    midtone: hsl.integer(26, 42, 44),
    highlight: hsl.integer(87, 83, 94),
    strength: 0.32,
  }
  readonly id = 'christmas'
  override readonly lamps = {
    color: hsl.integer(73, 90, 85),
    gain: 1.12,
  }
  readonly title = 'Christmas Eve'
}
