import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

const gritPitch = 0.0028

/** A copper image bitten into relief, with matte, blue-green corrosion caught in the low places. */
export default class VerdigrisCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Verdigris copper: the highlights stay burnished while the etched recesses collect mottled turquoise salts and dark oxide.'
  override readonly strength = 0.83
  override readonly title = 'Verdigris copper'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `fine pitting fades at ${fades(gritPitch, this.scale)}; the wash of corrosion stays`,
      },
      {
        base: 'light',
        description: 'polished copper reflects the room; powdery oxide is rough and mostly diffuse',
      },
      {
        base: 'texture',
        description: 'luminance controls the depth of the bite and how much copper stays exposed; the oxide blooms unevenly across the darker tones',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, luminance, position}: CanvasSurface) {
    const tone = luminance.clamp().pow(0.46).toVar('verdigrisTone')
    // An uneven wash runs down the panel. Two bands of corrosion distinguish fresh salts from darker, thicker oxide.
    const wash = mx_noise_float(position.mul(vec2(32, 9))).mul(0.31)
      .add(mx_noise_float(position.mul(92)).mul(0.13))
    const corrosion = tone.oneMinus().add(wash).toVar('verdigrisCorrosion')
    const oxide = corrosion.smoothstep(0.24, 0.6).toVar('verdigrisOxide')
    const crust = corrosion.smoothstep(0.32, 0.56).mul(corrosion.smoothstep(0.67, 1.05).oneMinus()).toVar('verdigrisCrust')
    const pitting = mx_noise_float(position.div(gritPitch)).negate().smoothstep(0.13, 0.67)
      .mul(fine(gritPitch)).mul(crust.mul(0.68).add(0.32)).toVar('verdigrisPitting')
    const copper = mix(vec3(0.26, 0.057, 0.024), vec3(0.98, 0.54, 0.31), tone).mul(wash.mul(0.24).add(1))
    // Retain the tonal structure under the corrosion: the highlights in the salts are brighter than any flecks in the deep etched shadows.
    const shade = tone.pow(1.5).mul(0.88).add(0.12)
    const salts = mix(vec3(0.039, 0.165, 0.135), vec3(0.14, 0.62, 0.46), crust)
      .mul(shade).mul(pitting.mul(-0.39).add(1))
    material.colorNode = mix(copper, salts, oxide)
    const etch = tone.mul(0.00038).add(crust.mul(0.00028)).sub(pitting.mul(oxide.mul(0.77).add(0.23)).mul(0.00022))
    material.normalNode = heightNormal(etch.mul(this.scale))
    material.metalnessNode = mix(float(0.81), float(0.05), oxide)
    material.roughnessNode = oxide.mul(0.56).add(pitting.mul(0.1)).add(0.21)
  }
}
