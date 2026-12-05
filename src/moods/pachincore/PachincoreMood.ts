import Mood from '../base/Mood.ts'
import FeverAmbience from './FeverAmbience.ts'

/** The Pachincore Orb’s fever: a pachinko machine playing spin after spin to a eurobeat of square waves. So far only its sound; its look comes with the orb. */
export default class PachincoreMood extends Mood {
  override readonly ambience = FeverAmbience
  readonly id = 'pachincore'
  readonly title = 'Fever'
}
