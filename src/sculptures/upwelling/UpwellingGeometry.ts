import CarvedGeometry from '../lib/CarvedGeometry.ts'
import Carving from '../lib/Carving.ts'
import {calf} from './calf.ts'
import {harpoon} from './harpoon.ts'
import {mother} from './mother.ts'
import {sea} from './sea.ts'

/** A humpback whale rising with her newborn on one flipper. */
export default class UpwellingGeometry extends CarvedGeometry {
  constructor(cinematic = false) {
    const stone = new Carving(cinematic ? 6 : 1)
    const whale = mother(stone)
    harpoon(stone, whale)
    calf(stone)
    sea(stone)
    super(stone)
  }
}
