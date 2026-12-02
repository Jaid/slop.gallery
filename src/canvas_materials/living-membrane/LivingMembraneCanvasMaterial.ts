import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

/** Wet, waxy tissue with tiny vessels branching from broad channels beneath the image. */
export default class LivingMembraneCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A wet translucent membrane with branching oxblood vessels and an irregular, waxy surface.'
  override readonly strength = 0.62
  override readonly title = 'Living membrane'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'capillaries and pores soften before they break up into pixels',
      },
      {
        base: 'light',
        description: 'tissue mounds and raised veins carry a wet highlight',
      },
      {
        base: 'texture',
        description: 'the image is visible through the tissue; fine vessels stand out against pale ink',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    // The zero crossings of smooth warped noise form channels. Finer channels follow a different axis and die away from their parent bed.
    const drift = mx_noise_float(position.mul(5)).mul(0.11)
    const structure = position.add(vec2(drift, mx_noise_float(position.mul(4.3).add(3)).mul(0.085)))
    const tissue = mx_noise_float(structure.mul(vec2(9, 15))).toVar('tissue')
    const channel = tissue.add(mx_noise_float(structure.mul(27)).mul(0.19)).abs().toVar('vesselChannel')
    const bed = mx_noise_float(structure.mul(12).add(6)).smoothstep(-0.24, 0.46)
    const trunk = channel.div(bed.mul(0.84).add(0.36)).smoothstep(0.013, 0.142).oneMinus().mul(fine(0.007))
    const web = mx_noise_float(structure.mul(vec2(31, 49)).add(tissue.mul(1.8))).abs().smoothstep(0.018, 0.14).oneMinus()
    const veins = trunk.mul(0.77).add(web.mul(channel.smoothstep(0.09, 0.35).oneMinus()).mul(fine(0.0025)).mul(0.47)).clamp().toVar('veins')
    const pores = mx_noise_float(position.mul(350)).smoothstep(0.23, 0.62).mul(fine(0.0035))
    const flesh = image.mul(vec3(1.1, 0.73, 0.69)).add(vec3(0.033, 0.007, 0.01).mul(tissue.add(0.58).clamp()))
    const blood = flesh.mul(vec3(0.78, 0.21, 0.26)).add(vec3(0.087, 0.003, 0.01).mul(luminance.sqrt()))
    material.colorNode = mix(flesh, blood, veins.mul(0.82)).mul(pores.mul(-0.28).add(1))
    material.normalNode = heightNormal(tissue.mul(0.0045).add(veins.mul(0.00135)).sub(pores.mul(0.0004)))
    material.roughnessNode = mix(float(0.51), float(0.24), veins.mul(0.55).add(tissue.add(0.5).clamp().mul(0.45)))
    material.clearcoat = 0.57
    material.clearcoatRoughness = 0.24
  }
}
