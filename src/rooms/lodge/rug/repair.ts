import {BoxGeometry} from 'three/webgpu'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'
import RugMaterial from '#src/lib/materials/RugMaterial.ts'

const {size, thickness} = lodgeInterior.rug
export default {
  geometry: () => new BoxGeometry(size[0], thickness, size[1]).translate(0, thickness / 2, 0),
  material: () => new RugMaterial(size),
}
