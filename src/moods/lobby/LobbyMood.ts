import reverberation from '#src/lib/audio/transformers/reverberation.ts'

import RoomMood, {roomMusicFade} from '../base/RoomMood.ts'
import SlowWaltzAmbience from './SlowWaltzAmbience.ts'

/** The Lobby’s own: marble under a glass vault, long and bright, and a slow waltz on a piano somewhere under it, coming up slowly once the listener stays. */
export default class LobbyMood extends RoomMood {
  override readonly ambience = SlowWaltzAmbience
  override readonly ambienceFade = roomMusicFade
  readonly id = 'lobby'
  readonly title = 'Glass vault'
  // Marble under a glass vault: long and bright.
  override readonly transformer = reverberation({
    decay: 2.1,
    predelay: 0.022,
    brightness: [9000, 2600],
    early: [[0.011, 0.5], [0.023, 0.35], [0.041, 0.25]],
    wet: 0.2,
  })
}
