import hsl from 'okhsl'

import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood from '../base/RoomMood.ts'

/** Warm opal lights and cool shadows under the cross vaults. The tiled hall answers a step with a short, bright flutter. */
export default class CorridorMood extends RoomMood {
  override readonly fov = 10
  override readonly grade = {
    shadow: hsl.integer(202, 25, 6),
    midtone: hsl.integer(158, 12, 46),
    highlight: hsl.integer(67, 100, 95),
    strength: 0.18,
  }
  readonly id = 'corridor'
  readonly title = 'Ginkgo arcade'
  override readonly transformer = reverberation({
    decay: 1.35,
    predelay: 0.005,
    brightness: [6400, 2300],
    flutter: [0.017, 6, 0.35],
    wet: 0.17,
  })
}
