import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {color, mix, mx_noise_float} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

const pitting = 0.006
const bloom = 0.028

/** An image developed as a patina on burnished copper. */
export default class VerdigrisCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Verdigris: blue-green corrosion colors the dark copper, giving way to warm metal in the highlights.'
  override readonly strength = 0.95
  override readonly title = 'Verdigris copper'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the fine pits fade at ${fades(pitting, this.scale)}, leaving the broader stains`,
      },
      {
        base: 'light',
        description: 'bare copper reflects the room in broad warm highlights; the pitted blue-green corrosion is rough and matte',
      },
      {
        base: 'texture',
        description: 'luminance controls both the depth of the image and the color of the patina, from copper to turquoise to deep mineral green',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, luminance, position}: CanvasSurface) {
    const stains = mx_noise_float(position.div(bloom)).mul(fine(bloom))
    const pits = mx_noise_float(position.div(pitting).add(8.7)).mul(fine(pitting)).toVar('verdigrisPits')
    const tone = luminance.clamp().pow(0.43).toVar('verdigrisTone')
    const age = tone.oneMinus().add(stains.mul(0.073)).add(pits.mul(0.035))
    const oxide = age.smoothstep(0.12, 0.55).toVar('verdigrisOxide')
    const patina = age.smoothstep(0.27, 0.72).toVar('verdigrisPatina')
    const copper = mix(color(0xF8_B4_88), color(0xB6_6E_51), oxide)
    const mineral = mix(color(0x60_C6_B4), color(0x28_60_62), age.smoothstep(0.44, 1))
    // Keep the image’s shading independent of oxide coverage so the change in metalness doesn’t swallow its edges.
    material.colorNode = mix(copper, mineral, patina).mul(tone.mul(0.88).add(0.12)).mul(pits.mul(0.1).add(1))
    material.normalNode = heightNormal(pits.mul(oxide).mul(0.00023))
    material.metalnessNode = patina.mul(-0.47).add(0.56)
    material.roughnessNode = patina.mul(0.43).add(0.37)
  }
}
