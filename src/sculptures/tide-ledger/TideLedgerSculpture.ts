import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class TideLedgerSculpture extends Sculpture {
  readonly description = 'A ram’s horn shell keeps two records of its growth. Raised lines fork across its back; a cut along the other flank lays open the chambers, each a little deeper than the last.'
  readonly id = 'tide-ledger'
  // About 2.21 m³ of carving stone at 2500 kg/m³.
  readonly mass = 5520
  readonly metadata = metadata
  readonly size: Vec3 = [2.91, 3.49, 2.03]
  readonly title = 'Tide Ledger'

  async loadModel() {
    const {default: Model} = await import('./components/TideLedgerSculptureModel/index.tsx')
    return Model
  }
}
