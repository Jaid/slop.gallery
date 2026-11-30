import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class TideLedgerSculpture extends Sculpture {
  readonly description = 'A shell laid open like a ledger. Each chamber records a little more space than the last, until the final one opens to the room. On the uncut back, growth rings cross the keel.'
  readonly id = 'tide-ledger'
  // 1.90 m³ of carving stone at 2500 kg/m³.
  readonly mass = 4750
  readonly metadata = metadata
  readonly size: Vec3 = [2.66, 3.24, 1.83]
  readonly title = 'Tide Ledger'

  async loadModel() {
    const {default: Model} = await import('./components/TideLedgerSculptureModel/index.tsx')
    return Model
  }
}
