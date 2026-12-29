import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class TheTwelfthHourSculpture extends Sculpture {
  readonly description = 'Above the temple gate, a scarab strains to lift the sun, still tangled in its rings of hours. Look through the lace of the wings. On the far side of the sun, something is looking back.'
  readonly id = 'the-twelfth-hour'
  // Where its forms run into each other counts once: 5.31 m³ of carving stone at 2500 kg/m³.
  readonly mass = 13_280
  readonly metadata = metadata
  readonly size: Vec3 = [3.12, 5.17, 2.97]
  readonly title = 'The Twelfth Hour'

  async loadModel() {
    const {default: Model} = await import('./components/TheTwelfthHourSculptureModel/index.tsx')
    return Model
  }
}
