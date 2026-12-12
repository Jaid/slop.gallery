import type {LightingModelDirectInput, Node, NodeBuilder} from 'three/webgpu'

import {cameraViewMatrix, normalView, vec4} from 'three/tsl'
import {PhysicalLightingModel} from 'three/webgpu'

type Vec3 = Node<'vec3'>
type Flash = {
  directFocus: number
  indirectFocus: number
  indirectStrength: number
}

/** Reflections from layers or fibers within a polished stone, in addition to the gloss of its surface. */
export default abstract class FlashLightingModel extends PhysicalLightingModel {
  constructor(private readonly tint: Vec3, private readonly profile: Flash) {
    super()
  }

  override direct(input: LightingModelDirectInput, builder: NodeBuilder) {
    super.direct(input, builder)
    const light = input.lightDirection as Vec3
    const irradiance = normalView.dot(light).clamp().mul(input.lightColor as Vec3)
    const specular = input.reflectedLight.directSpecular as Vec3
    specular.addAssign(irradiance.mul(this.flash(light, this.profile.directFocus)).mul(this.tint))
  }

  /** How strongly the inclusions reflect light from this direction (in view space) toward the eye. */
  protected abstract flash(light: Vec3, focus: number): Node<'float'>

  override indirectSpecular(builder: NodeBuilder) {
    super.indirectSpecular(builder)
    const {irradiance, reflectedLight} = builder.context as {
      irradiance: Vec3
      reflectedLight: {indirectSpecular: Vec3}
    }
    // Approximate the room’s diffuse light by a broader, fainter source overhead.
    const overhead = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz
    reflectedLight.indirectSpecular.addAssign(irradiance.mul(this.flash(overhead, this.profile.indirectFocus)).mul(this.tint).mul(this.profile.indirectStrength))
  }
}
