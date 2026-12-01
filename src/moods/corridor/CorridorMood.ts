import hsl from 'okhsl'

import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood from '../base/RoomMood.ts'

/** The Corridor’s own: a tiled passage with a flutter of its own, where the dark between the lanterns deepens while their glow holds and the view widens, so the long way back looks longer still. */
export default class CorridorMood extends RoomMood {
  override readonly fov = 10
  // The dark between the lanterns deepens, while their glow holds.
  override readonly grade = {
    shadow: hsl.integer(218, 32, 6),
    midtone: hsl.integer(189, 24, 40),
    highlight: hsl.integer(67, 100, 95),
    strength: 0.18,
  }
  readonly id = 'corridor'
  readonly title = 'The Sounding Line'
  // A tiled passage with a flutter of its own.
  override readonly transformer = reverberation({
    decay: 1.1,
    predelay: 0.005,
    brightness: [5500, 1600],
    flutter: [0.017, 6, 0.35],
    wet: 0.17,
  })
}
