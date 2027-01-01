import {BoxGeometry} from 'three/webgpu'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

import LodgeCarpet from '../base/LodgeCarpet.ts'
import LozengeMaterial from './LozengeMaterial.ts'

const {size: [width, depth], thickness} = lodgeInterior.rug

/** The Lodge’s flat-woven kilim: a rust field with a nested lozenge medallion, a comb of latches on its rim and a chain of diamonds in the border. */
export default class LozengeCarpet extends LodgeCarpet {
  override readonly title = 'Lozenge kilim'

  override createGeometry() {
    const box = new BoxGeometry(width, thickness, depth)
    return box.translate(0, thickness / 2, 0)
  }

  override createMaterial() {
    return new LozengeMaterial
  }
}
