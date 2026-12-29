import type {Node, NodeBuilder} from 'three/webgpu'

import {cameraViewMatrix, normalView, positionViewDirection, roughness, vec4} from 'three/tsl'

import FlashLightingModel from '../lib/FlashLightingModel.ts'

type Vec3 = Node<'vec3'>

/** The bisector toward the light and eye, tending to zero where the two are opposite. */
const halfVector = (light: Vec3) => {
  const half = light.add(positionViewDirection)
  return half.div(half.dot(half).max(0.00001).sqrt())
}

/** A broad, colored reflection just under the polish. Where the inclusions lean one way, its peak moves away from the highlight on the surface. */
export default class LusterLightingModel extends FlashLightingModel {
  private readonly axis: Vec3
  private readonly polish: number

  constructor(tint: Vec3, {focus, polish, strength, tilt}: {
    /** sharpness of the luster in the room’s diffuse light; a direct light focuses it more tightly */
    focus: number
    /** strength of the overhead reflection in the polish itself */
    polish: number
    strength: number
    /** lean of the inclusions, in view space and shorter than a unit normal */
    tilt: Vec3
  }) {
    super(tint, {
      directFocus: focus * 3,
      indirectFocus: focus,
      indirectStrength: strength,
    })
    this.axis = normalView.add(tilt).normalize()
    this.polish = polish
  }

  protected override flash(light: Vec3, focus: number) {
    return this.axis.dot(halfVector(light)).clamp().pow(focus)
  }

  override indirectSpecular(builder: NodeBuilder) {
    super.indirectSpecular(builder)
    const {irradiance, reflectedLight} = builder.context as {
      irradiance: Vec3
      reflectedLight: {indirectSpecular: Vec3}
    }
    // A much tighter, colorless image of the light overhead on the polish. Direct lights already make this reflection.
    const overhead = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz
    const gloss = normalView.dot(halfVector(overhead)).clamp()
    const focus = roughness.mul(0.6).add(0.1).pow2().reciprocal().mul(3)
    // Even away from the highlight a little of the diffuse fill reflects at grazing angles.
    const rim = normalView.dot(positionViewDirection).clamp().oneMinus().pow(3).mul(roughness.oneMinus()).mul(0.32)
    reflectedLight.indirectSpecular.addAssign(irradiance.mul(gloss.pow(focus).add(rim)).mul(this.polish))
  }
}
