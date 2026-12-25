import CarvedGeometry from '../lib/CarvedGeometry.ts'
import Carving from '../lib/Carving.ts'
import {keeper} from './keeper.ts'
import {kraken} from './kraken.ts'
import {lantern} from './lantern.ts'
import {openings} from './openings.ts'
import {reef} from './reef.ts'
import {tower} from './tower.ts'

/** A kraken climbing a lighthouse, whose keeper holds out a light to it. */
export default class LastWatchGeometry extends CarvedGeometry {
  constructor(cinematic = false) {
    const stone = new Carving(cinematic ? 4 : 1)
    tower(stone)
    openings(stone)
    lantern(stone)
    keeper(stone)
    reef(stone, kraken(stone))
    super(stone)
  }
}
