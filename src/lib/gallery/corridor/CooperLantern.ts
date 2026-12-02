import {CylinderGeometry, LatheGeometry, Vector2, Vector3} from 'three/webgpu'

import {rod} from '../lodgeInterior/place.ts'
import PendantBody from '../pendants/base/PendantBody.ts'

const facets = 8
/** Turn a profile of radius and height, leaving broad facets on the shade, glass and foot. */
const turn = (...points: Array<[number, number]>) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), facets)

/** A coopered lantern: eight amber panes captured between a flared foot and a folded metal shade. Origin at the middle of the glass. */
export default class CooperLantern extends PendantBody {
  readonly bottom = -0.256
  readonly hook = 0.245
  readonly id = 'cooper'
  readonly radius = 0.224

  frame() {
    const cap = turn([0, 0.12], [0.19, 0.12], [this.radius, 0.14], [this.radius, 0.15], [0.17, 0.17], [0.095, 0.219], [0.049, 0.22], [0.033, this.hook], [0, this.hook])
    const foot = turn([0, this.bottom], [0.032, -0.222], [0.034, -0.207], [0.137, -0.173], [0.15, -0.147], [0.146, -0.134], [0, -0.134])
    const stiles = Array.from({length: facets}, (_, i) => {
      const a = i * Math.PI * 2 / facets
      const at = (r: number, y: number) => new Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
      return rod(at(0.137, -0.14), at(0.177, 0.123), 0.009, 5)
    })
    return [cap, foot, ...stiles]
  }

  glow() {
    const glass = new CylinderGeometry(0.171, 0.131, 0.26, facets)
    return [glass.translate(0, -0.008, 0)]
  }
}
