import hsl from 'okhsl'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

import LodgeCarpet from '../base/LodgeCarpet.ts'
import ClothGeometry from '../lib/ClothGeometry.ts'
import HerizMaterial from './HerizMaterial.ts'

export const fringe = {
  color: hsl.integer(84, 40, 80),
  length: 0.07,
  spacing: 0.016,
}

/** A hand-knotted village carpet with a deep pile, which shines and darkens with the way it leans and gives way under the feet of the seats. */
export default class HerizCarpet extends LodgeCarpet {
  override readonly title = 'Heriz'

  override createGeometry() {
    return new ClothGeometry({
      fringe,
      roll: 0.014,
      seed: 'heriz',
      size: lodgeInterior.rug.size,
      stray: 0.007,
      thickness: 0.018,
    })
  }

  override createMaterial() {
    return new HerizMaterial(fringe)
  }
}
