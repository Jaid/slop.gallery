import type {Side} from '../shapes.ts'

import Obelisks, {plinth} from '../Obelisks.ts'
import WaterPedestal from './WaterPedestal.ts'

const {PI} = Math

/** The same needles, inscribed on all four flanks and with water around their plinths. The sun stands low on the flanks to the sides, where it rises and sets. */
export default class extends Obelisks {
  protected override getPlinth(x: number, z: number) {
    return new WaterPedestal(this.mesh, plinth, x, z, 2)
  }

  protected override obelisk(side: Side) {
    super.obelisk(side)
    this.inscribe(side, PI, {detail: 4})
    for (const flank of [-1, 1]) {
      this.inscribe(side, flank * PI / 2, {
        boat: 0.62,
        detail: 4,
        lotus: 0.83,
        sun: 0.745,
        waves: [0.55, 0.5],
      })
    }
  }
}
