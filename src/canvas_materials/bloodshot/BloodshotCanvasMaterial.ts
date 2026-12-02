import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'
import {color, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class BloodshotCanvasMaterial extends CanvasMaterial {
  override readonly description = 'The picture lies on a slick, bloodshot membrane. Raised oxblood vessels divide into threadlike capillaries above a translucent bruise.'
  override readonly strength = 0.59
  override readonly title = 'Bloodshot emulsion'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the finest vessels fade before the thicker trunks, leaving the diffuse stain underneath',
      },
      {
        base: 'light',
        description: 'wet highlights run along the swollen vessels over satin emulsion',
      },
      {
        base: 'texture',
        description: 'RGB in the membrane, blood red in thin ink and nearly black in the shadows',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    const tissue = position.add(vec2(mx_noise_float(position.mul(9)), mx_noise_float(position.mul(7).add(1.8))).mul(0.025))
    const flow = mx_noise_float(tissue.mul(vec2(7.5, 3.6))).add(mx_noise_float(tissue.mul(29)).mul(0.062))
    // Zero sets instead of stripes. A daughter only leaves its parent during the positive lobe of a second field, so the two fork and rejoin without crossing like scratches.
    const fork = flow.sub(mx_noise_float(tissue.mul(14).add(2.8)).max(0).mul(0.47))
    const tributary = fork.add(mx_noise_float(tissue.mul(25).add(9)).max(0).mul(0.22))
    const bruise = flow.abs().min(fork.abs()).smoothstep(0, 0.14).oneMinus()
    const swollen = flow.abs().smoothstep(0, 0.027).oneMinus().mul(fine(0.008))
    const branch = fork.abs().smoothstep(0, 0.017).oneMinus().mul(fine(0.0045))
    const capillary = tributary.abs().smoothstep(0, 0.009).oneMinus().mul(fine(0.0022))
    const veins = swollen.max(branch).max(capillary)
    const blood = mix(color(hsl.integer(10, 78, 20)), color(hsl.integer(22, 94, 42)), luminance.sqrt())
    const skin = mx_noise_float(tissue.mul(58)).mul(fine(0.017)).mul(0.5).add(0.5)
    const membrane = image.mul(mix(vec3(1, 0.9, 0.87), vec3(0.83, 0.29, 0.37), bruise)).add(vec3(0.041, 0.012, 0.02).mul(bruise).mul(skin))
    material.colorNode = mix(membrane, blood, veins.mul(0.94))
    material.normalNode = heightNormal(veins.mul(0.0011).add(bruise.mul(0.0015)).add(skin.mul(0.0008)))
    material.roughnessNode = skin.mul(0.17).add(0.39).sub(veins.mul(0.26))
    material.clearcoatNode = veins.mul(0.44).add(0.36)
    material.clearcoatRoughness = 0.17
    material.clearcoatNormalNode = material.normalNode
  }
}
