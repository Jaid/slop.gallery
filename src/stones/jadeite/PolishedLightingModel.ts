import type {Node, NodeBuilder} from 'three/webgpu'

import {cameraViewMatrix, luminance, materialEnvIntensity, normalView, positionViewDirection, roughness, vec4} from 'three/tsl'

import TranslucentLightingModel from '../lib/TranslucentLightingModel.ts'

/** The gallery’s reflection environment is low dynamic range. Give its four light boxes and the patch of sky directly overhead their brilliance back in a hard polish. */
export default class PolishedLightingModel extends TranslucentLightingModel {
  override indirectSpecular(builder: NodeBuilder) {
    super.indirectSpecular(builder)
    const {radiance, reflectedLight} = builder.context as {
      radiance: Node<'vec3'>
      reflectedLight: {indirectSpecular: Node<'vec3'>}
    }
    const overhead = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz
    const reflected = positionViewDirection.negate().reflect(normalView)
    const elevation = reflected.dot(overhead)
    // Find the bright parts of the sky before the scene’s intensity scales it. Keep a softer reflection of the horizon even on the flat sides of the block.
    const brightness = luminance(radiance).div(materialEnvIntensity.max(0.001))
    const boxes = brightness.smoothstep(0.64, 0.96)
    const sky = elevation.smoothstep(-0.02, 0.23).mul(0.24)
    const lobe = elevation.clamp().pow(112).mul(1.9).add(sky).add(boxes)
    const gloss = roughness.smoothstep(0.09, 0.32).oneMinus()
    // Scale only what the surface already reflects, retaining its Fresnel falloff and the room’s changing light.
    reflectedLight.indirectSpecular.mulAssign(lobe.mul(gloss).mul(17).add(2))
  }
}
