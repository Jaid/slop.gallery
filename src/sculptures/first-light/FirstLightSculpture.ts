import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class FirstLightSculpture extends Sculpture {
  readonly description = 'A hand breaks the surface of a pool. A lotus opens against one fingertip, its stem held by the thumb. Below the knuckles on the other side, a bee is just spreading its wings.'
  readonly id = 'first-light'
  // Where its forms run into each other counts once: 4.57 m³ of carving stone at 2500 kg/m³.
  readonly mass = 11_420
  readonly metadata = metadata
  readonly size: Vec3 = [3.15, 5.02, 2.61]
  readonly title = 'First Light'

  async loadModel() {
    const {default: Model} = await import('./components/FirstLightSculptureModel/index.tsx')
    return Model
  }
}
