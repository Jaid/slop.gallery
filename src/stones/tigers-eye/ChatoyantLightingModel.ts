import type {LightingModelDirectInput, Node, NodeBuilder} from 'three/webgpu'

import {cameraViewMatrix, normalView, positionViewDirection, vec4} from 'three/tsl'
import {PhysicalLightingModel} from 'three/webgpu'

type Vec3 = Node<'vec3'>

/** A cylindrical specular lobe from aligned inclusions under the polished quartz surface. */
export default class ChatoyantLightingModel extends PhysicalLightingModel {
  constructor(readonly fiber: Vec3, readonly tint: Vec3) {
    super()
  }

  override direct(input: LightingModelDirectInput, builder: NodeBuilder) {
    super.direct(input, builder)
    const direction = input.lightDirection as Vec3
    const irradiance = normalView.dot(direction).clamp().mul(input.lightColor as Vec3)
    const specular = input.reflectedLight.directSpecular as Vec3
    specular.addAssign(irradiance.mul(this.flash(direction, 75)).mul(this.tint))
  }

  override indirectSpecular(builder: NodeBuilder) {
    super.indirectSpecular(builder)
    const {irradiance, reflectedLight} = builder.context as {
      irradiance: Vec3
      reflectedLight: {indirectSpecular: Vec3}
    }
    const overhead = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz
    reflectedLight.indirectSpecular.addAssign(irradiance.mul(this.flash(overhead, 23)).mul(this.tint).mul(0.44))
  }

  private flash(direction: Vec3, sharpness: number) {
    const half = direction.add(positionViewDirection)
    const acrossFiber = half.dot(this.fiber).pow2().div(half.dot(half).max(0.00001)).clamp().oneMinus().pow(sharpness)
    // End-on fibers show dark dots instead of a silk ribbon. Also hide the lobe for lights below the surface.
    const side = normalView.dot(this.fiber).abs().smoothstep(0.68, 0.99).oneMinus()
    return acrossFiber.mul(side).mul(normalView.dot(direction).smoothstep(0, 0.32))
  }
}
