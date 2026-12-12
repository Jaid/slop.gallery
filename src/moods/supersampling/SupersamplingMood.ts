import Mood from '../base/Mood.ts'
import ConvergeAmbience from './ConvergeAmbience.ts'

/** The Supersampling Orb’s convergence: picture after picture rendered sample by sample, a chord clearing from grain into pure intervals. So far only its sound; its look comes with the orb. */
export default class SupersamplingMood extends Mood {
  override readonly ambience = ConvergeAmbience
  readonly id = 'supersampling'
  readonly title = 'Converge'
}
