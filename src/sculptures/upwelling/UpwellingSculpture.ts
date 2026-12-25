import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class UpwellingSculpture extends Sculpture {
  readonly description = 'A humpback lifts her sleeping newborn out of the deep toward its first breath. Meet her eye. Then walk around her and find what she has carried in her back for all these years.'
  readonly id = 'upwelling'
  // Where its forms run into each other counts once: 6.31 m³ of carving stone at 2500 kg/m³.
  readonly mass = 15_780
  readonly metadata = metadata
  readonly size: Vec3 = [3.06, 5.06, 2.87]
  readonly title = 'Upwelling'

  async loadModel() {
    const {default: Model} = await import('./components/UpwellingSculptureModel/index.tsx')
    return Model
  }
}
