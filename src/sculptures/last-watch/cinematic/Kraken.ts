import type Cage from '../../lib/Cage.ts'

import Solid from '../../lib/Solid.ts'
import Kraken from '../Kraken.ts'
import Scars from './Scars.ts'
import Warts from './Warts.ts'

/** The same kraken, scarred and covered in warts. */
export default class extends Kraken {
  override carve(cage: Cage) {
    const {carving} = this.mesh
    const scars = new Scars
    const carved = cage.carve(carving, {relief: scars})
    // The skin that shows, not the coarse one that comes with the colliders.
    const skin = new Solid(carving.parts.at(-1)!)
    const warts = new Warts(this.mesh, skin, scars)
    warts.apply()
    return carved
  }
}
