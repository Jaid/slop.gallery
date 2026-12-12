import Mood from '../base/Mood.ts'
import RecorderAmbience from './RecorderAmbience.ts'

/** The Scribble Orb’s recorder lesson: a child practicing “Ode to Joy” on a school recorder while somebody colors something in. So far only its sound; its look comes with the orb. */
export default class ScribbleMood extends Mood {
  override readonly ambience = RecorderAmbience
  readonly id = 'scribble'
  readonly title = 'Recorder lesson'
}
