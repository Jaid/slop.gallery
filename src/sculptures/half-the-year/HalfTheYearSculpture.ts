import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class HalfTheYearSculpture extends Sculpture {
  readonly description = 'Beneath a halo of thorns, Persephone sheds a single tear. Follow the roses through her hair to the face she wears in the underworld. The last flower opens in the hollow of an eye.'
  readonly id = 'half-the-year'
  // Where its forms run into each other counts once: 13.96 m³ of carving stone at 2500 kg/m³.
  readonly mass = 34_910
  readonly metadata = metadata
  readonly size: Vec3 = [3.14, 5.18, 3.06]
  readonly title = 'Half the Year'

  async loadModel() {
    const {default: Model} = await import('./components/HalfTheYearSculptureModel/index.tsx')
    return Model
  }
}
