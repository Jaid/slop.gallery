import CarvedGeometry from '../lib/CarvedGeometry.ts'
import Carving from '../lib/Carving.ts'
import {dial} from './dial.ts'
import {grip} from './grip.ts'
import {breast, mantle} from './mantle.ts'
import {mask} from './mask.ts'

/** An owl with a face on either side of its head, perched on a dial without hands. */
export default class NoctuaryGeometry extends CarvedGeometry {
  constructor(cinematic = false) {
    const stone = new Carving(cinematic ? 4 : 1)
    dial(stone)
    grip(stone)
    breast(stone)
    mantle(stone)
    mask(stone)
    super(stone)
  }
}
