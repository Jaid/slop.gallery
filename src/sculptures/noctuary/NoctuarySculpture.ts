import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class NoctuarySculpture extends Sculpture {
  readonly description = 'An owl keeps the hours of darkness on a clock without hands. Look through the eye of the star. Then go around behind the pinions to find the other face, fast asleep.'
  readonly id = 'noctuary'
  // Where its forms run into each other counts once: 8.79 m³ of carving stone at 2500 kg/m³.
  readonly mass = 21_970
  readonly metadata = metadata
  readonly size: Vec3 = [3.12, 5.08, 2.74]
  readonly title = 'Noctuary'

  async loadModel() {
    const {default: Model} = await import('./components/NoctuarySculptureModel/index.tsx')
    return Model
  }
}
