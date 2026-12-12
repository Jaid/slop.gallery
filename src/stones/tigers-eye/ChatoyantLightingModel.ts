import type {Node} from 'three/webgpu'

import {normalView, positionViewDirection} from 'three/tsl'

import FlashLightingModel from '../lib/FlashLightingModel.ts'

type Vec3 = Node<'vec3'>

/** A cylindrical specular lobe from aligned inclusions under the polished quartz surface. */
export default class ChatoyantLightingModel extends FlashLightingModel {
  constructor(private readonly fiber: Vec3, tint: Vec3) {
    super(tint, {
      directFocus: 75,
      indirectFocus: 23,
      indirectStrength: 0.44,
    })
  }

  protected override flash(direction: Vec3, sharpness: number) {
    const half = direction.add(positionViewDirection)
    const acrossFiber = half.dot(this.fiber).pow2().div(half.dot(half).max(0.00001)).clamp().oneMinus().pow(sharpness)
    // End-on fibers show dark dots instead of a silk ribbon. Also hide the lobe for lights below the surface.
    const side = normalView.dot(this.fiber).abs().smoothstep(0.68, 0.99).oneMinus()
    return acrossFiber.mul(side).mul(normalView.dot(direction).smoothstep(0, 0.32))
  }
}
