import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class SutureSculpture extends Sculpture {
  readonly description = 'An ammonite stands on its outer whorl. One face keeps the growth ribs of the shell; the other is cut back to a spiral staircase of empty chambers.'
  readonly id = 'suture'
  // 3.44 m³ of carved stone at 2500 kg/m³.
  readonly mass = 8600
  readonly metadata = metadata
  readonly size: Vec3 = [2.83, 3.65, 2.06]
  readonly title = 'Suture'

  async loadModel() {
    const {default: Model} = await import('./components/SutureSculptureModel/index.tsx')
    return Model
  }
}
