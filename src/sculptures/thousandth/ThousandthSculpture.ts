import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class ThousandthSculpture extends Sculpture {
  readonly description = 'The pillow still holds the hollow of a head. The sheet has folded itself into one last crane, and half of it is alive. Find the small hand on its neck and the one that has let go. Then walk around and see who is leaving.'
  readonly id = 'thousandth'
  // Where its forms run into each other counts once: 1.24 m³ of carving stone at 2500 kg/m³.
  readonly mass = 3100
  readonly metadata = metadata
  readonly size: Vec3 = [3.13, 5.07, 2.17]
  readonly title = 'Thousandth'

  async loadModel() {
    const {default: Model} = await import('./components/ThousandthSculptureModel/index.tsx')
    return Model
  }
}
