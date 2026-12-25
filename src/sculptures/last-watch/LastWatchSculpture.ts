import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class LastWatchSculpture extends Sculpture {
  readonly description = 'Eight arms are taking the lighthouse. High on the gallery, the keeper holds out a second, smaller light. Follow the coils back down to the little door in the lee of the tower.'
  readonly id = 'last-watch'
  // Where its forms run into each other counts once: 7.85 m³ of carving stone at 2500 kg/m³.
  readonly mass = 19_630
  readonly metadata = metadata
  readonly size: Vec3 = [3.13, 5.14, 3]
  readonly title = 'Last Watch'

  async loadModel() {
    const {default: Model} = await import('./components/LastWatchSculptureModel/index.tsx')
    return Model
  }
}
