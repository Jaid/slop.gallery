import hsl from 'okhsl'

import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood from '../base/RoomMood.ts'

/** Cool ceramic in the shadows, with a bright tail to the echoes off the vault. */
export default class CorridorMood extends RoomMood {
  override readonly fov = 4
  override readonly grade = {
    shadow: hsl.integer(194, 31, 4),
    midtone: hsl.integer(167, 14, 35),
    highlight: hsl.integer(78, 42, 97),
    strength: 0.18,
  }
  readonly id = 'corridor'
  readonly title = 'Meridian'
  override readonly transformer = reverberation({
    decay: 1.35,
    predelay: 0.007,
    brightness: [8200, 2800],
    flutter: [0.022, 5, 0.27],
    wet: 0.18,
  })
}
