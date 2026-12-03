import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood from '../base/RoomMood.ts'

/** The Hallway’s own: a narrow papered hall under a low ceiling, whose paper takes the edge off a short, close answer. */
export default class HallwayMood extends RoomMood {
  readonly id = 'hallway'
  readonly title = 'Papered hall'
  // A narrow papered hall under a low ceiling, close and soft.
  override readonly transformer = reverberation({
    decay: 0.8,
    predelay: 0.004,
    brightness: [5200, 1500],
    early: [[0.012, 0.3], [0.021, 0.16]],
    wet: 0.13,
  })
}
