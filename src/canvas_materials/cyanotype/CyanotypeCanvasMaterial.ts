import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {color, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

/** A photographic image developed in Prussian blue on softly mottled watercolor paper. */
export default class CyanotypeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Cyanotype: a sun-developed image in Prussian blue, washed into the mottled fibers of warm cotton paper.'
  override readonly strength = 1
  override readonly title = 'Cyanotype'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the fine paper grain fades out at ${fades(0.006, this.scale)}; the broader wash remains`,
      },
      {
        base: 'light',
        description: 'matte cotton paper with a shallow, uneven tooth',
      },
      {
        base: 'texture',
        description: 'luminance developed from deep Prussian blue in the shadows to pale paper in the highlights',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, luminance, position}: CanvasSurface) {
    // Imperfect coating and washing leave broad clouds as well as a much finer paper tooth.
    const wash = mx_noise_float(position.mul(vec2(16, 19))).mul(0.5).add(mx_noise_float(position.mul(37)).mul(0.25))
    const grain = mx_noise_float(position.mul(vec2(170, 210))).mul(fine(0.006))
    const exposure = luminance.pow(0.65).add(wash.mul(0.065)).add(grain.mul(0.018)).clamp()
    const blue = mix(color('#092c59'), color('#397cac'), exposure.smoothstep(0.02, 0.68))
    material.colorNode = mix(blue, color('#f1ead8'), exposure.smoothstep(0.53, 1).mul(0.95))
    material.normalNode = heightNormal(grain.mul(0.00018).add(wash.mul(0.00012)))
    material.roughness = 0.96
  }
}
