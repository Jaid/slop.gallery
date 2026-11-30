import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {color, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

const brushWidth = 0.022
const fiberSpan = 0.0035

/** A contact print in Prussian blue on hand-coated watercolor paper. */
export default class CyanotypeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Cyanotype: Prussian blue pools between brush marks, leaving the highlights as bare ivory paper.'
  override readonly strength = 1
  override readonly title = 'Cyanotype'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `paper tooth fades at ${fades(fiberSpan, this.scale)}`,
      },
      {
        base: 'light',
        description: 'matte cotton paper with a little relief along the fibers',
      },
      {
        base: 'texture',
        description: 'luminance becomes a single blue exposure, uneven where the sensitizer dried in brush marks; the lightest tones wash back to bare paper',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, luminance, position}: CanvasSurface) {
    const at = position.add(vec2(position.y.mul(0.23), 0))
    // A broad brush leaves lengthwise streaks and softer tide marks where strokes overlap.
    const wash = mx_noise_float(at.mul(vec2(1 / brushWidth, 5))).mul(fine(brushWidth)).mul(0.15).add(mx_noise_float(at.mul(8)).mul(0.14))
    const fibers = mx_noise_float(position.mul(vec2(1, 0.54)).div(fiberSpan)).mul(fine(fiberSpan)).toVar('cyanotypeFibers')
    const exposure = luminance.clamp().pow(0.46)
    const printed = exposure.oneMinus().mul(wash.add(fibers.mul(0.15)).add(1)).oneMinus().clamp()
    // A graded ink curve holds the blue through the midtones instead of diluting it with white.
    const blue = mix(color(0x06_1D_4C), color(0x16_7C_BD), printed.smoothstep(0.02, 0.76))
    const paper = color(0xF4_EE_DD).mul(fibers.mul(0.2).add(1))
    material.colorNode = mix(blue, paper, printed.smoothstep(0.56, 0.99))
    material.normalNode = heightNormal(fibers.mul(0.00019))
    material.roughness = 0.94
  }
}
