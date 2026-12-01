import hsl from 'okhsl'

import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood from '../base/RoomMood.ts'

/** The Meridian’s tiled surfaces carry a brighter, longer echo than the surrounding rooms. */
export default class CorridorMood extends RoomMood {
  override readonly fov = 3
  override readonly grade = {
    shadow: hsl.integer(197, 33, 6),
    midtone: hsl.integer(177, 14, 42),
    highlight: hsl.integer(67, 100, 95),
    strength: 0.22,
  }
  readonly id = 'corridor'
  readonly title = 'The Meridian'
  override readonly transformer = reverberation({
    decay: 1.6,
    predelay: 0.005,
    brightness: [6800, 2400],
    flutter: [0.022, 5, 0.22],
    wet: 0.17,
  })
}
