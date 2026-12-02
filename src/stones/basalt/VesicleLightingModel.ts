import type {LightingModelDirectInput, Node, NodeBuilder} from 'three/webgpu'

import {float, mix} from 'three/tsl'
import {PhysicalLightingModel} from 'three/webgpu'

export type BubbleCut = {
  /** far wall seen through the mouth, relative to the center of the unit-lattice bubble */
  back: Node<'vec3'>
  /** distance of that wall below the cut plane, in lattice units */
  depth: Node<'float'>
  fromView: Node<'mat3'>
  mouth: Node<'float'>
  /** outward normal of the cut plane in the bubble’s spherical frame */
  plane: Node<'vec3'>
  softness: Node<'float'>
}

/** A bubble lip can shade the wall across from it even when the mesh is fully lit. No shadow map can see this far inside the cut. */
export default class VesicleLightingModel extends PhysicalLightingModel {
  constructor(private readonly cut: BubbleCut) {
    super()
  }
  override direct(input: LightingModelDirectInput, builder: NodeBuilder) {
    const {back, depth, fromView, mouth, plane, softness} = this.cut
    const light = fromView.mul(input.lightDirection as Node<'vec3'>).normalize()
    // Starting on the sphere and heading toward the lamp, the second intersection is −2(back · light) units away.
    // The light can reach us only if that chord clears the plane of the cut before running into rock.
    const chord = back.dot(light).mul(-2).max(0)
    const clearsLip = chord.mul(light.dot(plane)).sub(depth).smoothstep(softness.negate(), softness)
    const lightColor = (input.lightColor as Node<'vec3'>).mul(mix(float(1), clearsLip, mouth))
    super.direct({
      ...input,
      lightColor,
    }, builder)
  }
}
