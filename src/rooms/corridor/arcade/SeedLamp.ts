import {CylinderGeometry, LatheGeometry, Vector2} from 'three/webgpu'

import PendantBody from '#src/lib/gallery/pendants/base/PendantBody.ts'

import turnedFlutes from './turnedFlutes.ts'

/** A ribbed milk-glass seedpod hung by its little turned calyx. Local origin is the center of the luminous body. */
export default class SeedLamp extends PendantBody {
  readonly bottom = -0.245
  readonly hook = 0.23
  readonly id = 'seedpod'
  readonly radius = 0.173

  frame() {
    const calyx = new LatheGeometry([[0.112, 0.12], [0.12, 0.14], [0.063, 0.16], [0.049, 0.192], [0.025, 0.199], [0.019, this.hook]].map(([r, y]) => new Vector2(r, y)), 16)
    const finial = new CylinderGeometry(0.046, 0.014, 0.05, 12)
    return [calyx, finial.translate(0, this.bottom + 0.025, 0)]
  }

  glow() {
    return [turnedFlutes([[0.038, -0.209], [0.115, -0.126, 0.05], [0.162, -0.041, 0.06], [0.173, 0.027, 0.06], [0.164, 0.077, 0.05], [0.137, 0.112, 0.03], [0.105, 0.136]], 8, 32)]
  }
}
