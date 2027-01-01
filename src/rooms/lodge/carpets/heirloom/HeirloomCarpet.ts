import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

import LodgeCarpet from '../base/LodgeCarpet.ts'
import ClothGeometry from '../lib/ClothGeometry.ts'
import HeirloomMaterial, {fringe} from './HeirloomMaterial.ts'

const {size, thickness} = lodgeInterior.rug

/** The lozenge kilim as if it had come off a loom generations ago: the same drawing in the same dyes, woven in steps, faded in bands and worn in front of the sofa, with its warp ends knotted into a fringe. */
export default class HeirloomCarpet extends LodgeCarpet {
  override readonly title = 'Heirloom kilim'

  override createGeometry() {
    return new ClothGeometry({
      fringe,
      roll: 0.008,
      seed: 'heirloom',
      size,
      stray: 0.01,
      thickness: thickness * 0.75,
    })
  }

  override createMaterial() {
    return new HeirloomMaterial
  }
}
