import Mood from '../base/Mood.ts'
import SaveRoomAmbience from './SaveRoomAmbience.ts'

/** The Millennium Orb’s save room: a slow arpeggio of glassy keys in the close hall of a console’s sound chip. So far only its sound; its look comes with the orb. */
export default class MillenniumMood extends Mood {
  override readonly ambience = SaveRoomAmbience
  readonly id = 'millennium'
  readonly title = 'Save room'
}
