import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood, {roomMusicFade} from '../base/RoomMood.ts'
import DaisyStepsAmbience from './DaisyStepsAmbience.ts'

/** The Antechamber’s own: a small room under a tall plaster dome, which sends a sound back down from its crown, and a marimba taking the stairs, coming up slowly once the listener stays. */
export default class AntechamberMood extends RoomMood {
  override readonly ambience = DaisyStepsAmbience
  override readonly ambienceFade = roomMusicFade
  readonly id = 'antechamber'
  readonly title = 'Plaster dome'
  // A small room under a tall plaster dome, which sends a sound back down from its crown.
  override readonly transformer = reverberation({
    decay: 1.9,
    predelay: 0.012,
    brightness: [8000, 2200],
    early: [[0.04, 0.38], [0.08, 0.2]],
    wet: 0.19,
  })
}
