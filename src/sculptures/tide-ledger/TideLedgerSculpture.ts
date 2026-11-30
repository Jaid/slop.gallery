import type {Vec3} from 'math'

import Sculpture from '../base/Sculpture.ts'
import metadata from './metadata.ts'

export default class TideLedgerSculpture extends Sculpture {
  readonly description = 'A coiled shell keeps a record of its growth. One flank is cut back to reveal a stair of empty chambers; on the other, the ribs run unbroken to the lip.'
  readonly id = 'tide-ledger'
  // The closed shell encloses 2.27 m³ of carving stone at 2500 kg/m³.
  readonly mass = 5675
  readonly metadata = metadata
  readonly size: Vec3 = [2.85, 3.68, 2.25]
  readonly title = 'Tide Ledger'

  async loadModel() {
    const {default: Model} = await import('./components/TideLedgerSculptureModel/index.tsx')
    return Model
  }
}
