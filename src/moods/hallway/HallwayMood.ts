import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood, {roomMusicFade} from '../base/RoomMood.ts'
import ElevatorBossaAmbience from './ElevatorBossaAmbience.ts'

/** The Hallway’s own: papered walls up its flights, short and soft, and the elevator bossa of a lobby that takes itself seriously, coming up slowly once the listener stays. */
export default class HallwayMood extends RoomMood {
  override readonly ambience = ElevatorBossaAmbience
  override readonly ambienceFade = roomMusicFade
  readonly id = 'hallway'
  readonly title = 'Elevator bossa'
  // Papered walls over stone and oak, up its flights: short and soft, as the Cell’s it borrowed before.
  override readonly transformer = reverberation({
    decay: 1,
    predelay: 0.012,
    brightness: [6000, 1700],
    early: [[0.011, 0.33], [0.024, 0.2]],
    wet: 0.14,
  })
}
