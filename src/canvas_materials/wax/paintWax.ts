import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the wax was rubbed in: the material’s fields, or the proof editor’s sliders */
export type WaxKnobs = {
  /** how milky the wax blooms over dark paint, against what it was made with */
  bloom: Amount
  /** how far the cloth polished the wax, 0 for none and 1 for a high polish */
  polish: Amount
}

/** A thin coat of beeswax rubbed over the paint: a milky bloom over the dark parts, polished smoother where the cloth went over it most. */
export default function paintWax(material: MeshPhysicalNodeMaterial, {image, luminance, position}: CanvasSurface, knobs: WaxKnobs) {
  const polish = amountNode(knobs.polish)
  // Patches of the cloth’s rubbing, streaked along its strokes.
  const rubbed = mx_noise_float(position.mul(vec2(7, 16)).add(mx_noise_float(position.mul(4)))).mul(0.52).add(mx_noise_float(position.mul(52)).mul(0.18)).add(0.5).clamp().toVar('waxRubbed')
  const bloom = rubbed.smoothstep(0.24, 0.78).mul(luminance.sqrt().oneMinus())
  material.colorNode = mix(image, color(hsl.integer(83, 43, 83)), bloom.mul(amountNode(knobs.bloom).mul(0.041)).min(1))
  material.normalNode = heightNormal(rubbed.mul(0.00095))
  material.roughnessNode = mix(polish.mul(-0.4).add(0.62), float(0.8), rubbed)
  material.clearcoatNode = polish.mul(0.64)
  material.clearcoatRoughnessNode = rubbed.mul(0.27).add(0.25)
}
