import type {Node} from 'three/webgpu'

import {normalView, positionViewDirection, refract} from 'three/tsl'

import FlashLightingModel from '../lib/FlashLightingModel.ts'

type Vec3 = Node<'vec3'>

/** The parallel fibers of tiger’s eye reflect across the fiber axis, forming a band of light rather than a pinpoint glint. */
export default class ChatoyantLightingModel extends FlashLightingModel {
  constructor(private readonly fibers: Vec3, tint: Vec3) {
    super(tint, {
      directFocus: 32,
      indirectFocus: 14,
      indirectStrength: 0.32,
    })
  }

  protected override flash(light: Vec3, focus: number) {
    // Bend both rays into quartz. A cylindrical fiber reflects their half-vector when it is orthogonal to the axis.
    const inward = (ray: Vec3) => refract(ray.negate(), normalView, 1 / 1.54)
    const half = inward(light).add(inward(positionViewDirection)).toVar()
    const axial = half.dot(this.fibers).pow2().div(half.dot(half).max(0.0001))
    return axial.mul(-focus).exp2()
  }
}
