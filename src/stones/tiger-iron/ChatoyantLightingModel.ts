import type {LightingModelDirectInput, Node, NodeBuilder} from 'three/webgpu'

import {cameraViewMatrix, normalView, positionViewDirection, refract, vec4} from 'three/tsl'
import {PhysicalLightingModel} from 'three/webgpu'

type Vec3 = Node<'vec3'>

/** The parallel fibers of tiger’s eye reflect across the fiber axis, forming a band of light rather than a pinpoint glint. */
export default class ChatoyantLightingModel extends PhysicalLightingModel {
  constructor(private readonly fibers: Vec3, private readonly tint: Vec3) {
    super()
  }

  override direct(input: LightingModelDirectInput, builder: NodeBuilder) {
    super.direct(input, builder)
    const light = input.lightDirection as Vec3
    const lightColor = input.lightColor as Vec3
    const specular = input.reflectedLight.directSpecular as Vec3
    specular.addAssign(lightColor.mul(normalView.dot(light).clamp()).mul(this.lobe(light, 32)).mul(this.tint))
  }

  override indirectSpecular(builder: NodeBuilder) {
    super.indirectSpecular(builder)
    const {irradiance, reflectedLight} = builder.context as {
      irradiance: Vec3
      reflectedLight: {indirectSpecular: Vec3}
    }
    const overhead = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz
    reflectedLight.indirectSpecular.addAssign(irradiance.mul(this.lobe(overhead, 14)).mul(this.tint).mul(0.32))
  }

  private lobe(light: Vec3, focus: number) {
    // Bend both rays into quartz. A cylindrical fiber reflects their half-vector when it is orthogonal to the axis.
    const inward = (ray: Vec3) => refract(ray.negate(), normalView, 1 / 1.54)
    const half = inward(light).add(inward(positionViewDirection)).toVar()
    const axial = half.dot(this.fibers).pow2().div(half.dot(half).max(0.0001))
    return axial.mul(-focus).exp2()
  }
}
