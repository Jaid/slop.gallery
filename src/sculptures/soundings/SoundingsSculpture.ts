import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class SoundingsSculpture extends Sculpture {
  readonly description = 'A nautilus cut open along its spiral. Sixteen chambers curl out from the eye; each holds a scoop of shade and a small window of daylight.'
  readonly id = 'soundings'
  // About 2.21 m³ of carving stone at 2500 kg/m³.
  readonly mass = 5520
  readonly metadata = metadata
  readonly size: Vec3 = [2.65, 3.57, 2.33]
  readonly title = 'Soundings'

  async loadModel() {
    const {default: Model} = await import('./components/SoundingsSculptureModel/index.tsx')
    return Model
  }
}
