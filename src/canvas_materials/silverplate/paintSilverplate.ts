import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_noise_float, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the plate was made: the material’s fields, or the proof editor’s sliders */
export type SilverplateKnobs = {
  /** how strongly the pale deposit’s grain shows, against what it was made with */
  grain: Amount
  /** how polished, and so how glossy and metallic, the bare silver is, 0 to 1 */
  polish: Amount
  /** how far the bare silver turns bright as it mirrors the bright field seen at a slant, 0 to 1 */
  reversal: Amount
}

/** how large the deposit’s grains are, in meters at scale 1 */
export const grainSize = 0.003

/** A daguerreotype’s pale grains scatter light while its bare silver reflects a dark field head-on and a bright one at a slant. */
export default function paintSilverplate(material: MeshPhysicalNodeMaterial, {fine, luminance, position, view}: CanvasSurface, knobs: SilverplateKnobs) {
  const polish = amountNode(knobs.polish)
  const deposit = luminance.sqrt().smoothstep(0.12, 0.87).toVar('silverDeposit')
  const field = view.x.abs().smoothstep(0.18, 0.65).mul(amountNode(knobs.reversal))
  const grain = mx_noise_float(position.mul(510)).mul(fine(grainSize)).mul(amountNode(knobs.grain))
  const silver = mix(vec3(0.016, 0.024, 0.033), vec3(1.08, 1.14, 1.2), field)
  const scattered = vec3(0.63, 0.58, 0.49).mul(field.mul(-0.55).add(1)).mul(grain.mul(0.16).add(1))
  material.colorNode = mix(silver, scattered, deposit)
  material.normalNode = heightNormal(grain.mul(deposit).mul(0.00017))
  material.roughnessNode = mix(polish.mul(-0.48).add(0.61), float(0.87), deposit)
  material.metalnessNode = deposit.oneMinus().mul(polish.mul(0.33))
}
