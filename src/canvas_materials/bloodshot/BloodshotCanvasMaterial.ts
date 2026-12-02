import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, mx_noise_vec3, mx_worley_noise_vec2, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class BloodshotCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Pigment trapped in a taut, bloodshot membrane. Fine red capillaries run into swollen claret vessels beneath its wet skin.'
  override readonly strength = 0.62
  override readonly title = 'Bloodshot vellum'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the capillaries fade before the thicker vessels and their bruises',
      },
      {
        base: 'light',
        description: 'wet highlights ride over the rounded vessels under a thin film',
      },
      {
        base: 'texture',
        description: 'the picture stains the skin, its palest ink revealing most of the blood below',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    const bend = mx_noise_vec3(position.mul(9)).xy.mul(0.024).add(mx_noise_vec3(position.mul(44)).xy.mul(0.0028))
    const tissue = position.add(bend).mul(vec2(8, 3.9))
    const cells = mx_worley_noise_vec2(tissue)
    const wall = cells.y.sub(cells.x)
    const bruise = wall.smoothstep(0.02, 0.25).oneMinus()
    const trunk = wall.smoothstep(0, 0.055).oneMinus().mul(fine(0.008))
    // A finer bed of winding capillaries terminates in the trunks, petering out away from them.
    const branching = mx_noise_float(tissue.mul(4.3).add(wall.mul(1.4))).abs()
    const capillary = branching.smoothstep(0, 0.095).oneMinus().mul(wall.smoothstep(0.06, 0.48).oneMinus()).mul(fine(0.0035))
    const vessel = trunk.max(capillary.mul(0.78))
    const pallor = image.mul(vec3(0.95, 0.87, 0.77)).add(vec3(0.048, 0.033, 0.028))
    const claret = vec3(0.23, 0.01, 0.031).mul(luminance.sqrt().add(0.32))
    material.colorNode = mix(pallor, claret, vessel.mul(0.88).add(bruise.mul(0.12)))
    material.normalNode = heightNormal(trunk.mul(0.0016).add(capillary.mul(0.00035)))
    material.roughnessNode = vessel.mul(-0.2).add(0.46)
    material.clearcoat = 0.45
    material.clearcoatRoughness = 0.19
  }
}
