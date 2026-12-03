import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'
import {color, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the silk was watered: the material’s fields, or the proof editor’s sliders */
export type MoireKnobs = {
  /** how strongly the silk catches grazing light */
  sheen: Amount
  /** how strongly the watermark is pressed in, against what it was made with */
  water: Amount
}

/** how many ribs run per meter at scale 1 */
export const ribCount = 620

const tau = 2 * Math.PI

/** Watered silk, moiré faille: fine ribs pressed into a watermark like wood grain, whose light and dark waves trade places as the light or the view moves. */
export default function paintMoire(material: MeshPhysicalNodeMaterial, {fine, image, position}: CanvasSurface, knobs: MoireKnobs) {
  // The watermark crushes the ribs unevenly: one wave tilts them up, the next down, so the waves swap brightness with the light.
  const wave = position.y.mul(26).add(mx_noise_float(position.mul(vec2(2.2, 5.5))).mul(3.4)).add(mx_noise_float(position.mul(vec2(7, 15))).mul(0.5))
  const pressed = wave.mul(tau).sin().mul(amountNode(knobs.water)).toVar('moirePressed')
  const ribPhase = position.y.mul(ribCount).add(pressed.mul(0.22))
  const rib = ribPhase.mul(tau).sin().add(ribPhase.mul(tau * 2).sin().mul(pressed).mul(0.45))
  material.colorNode = image.mul(pressed.mul(0.035).add(1))
  material.normalNode = heightNormal(rib.mul(fine(1 / ribCount)).mul(0.00018).add(pressed.mul(0.0006)))
  material.roughnessNode = pressed.mul(0.08).add(0.36)
  material.sheenNode = color(hsl.integer(80, 28, 94)).mul(amountNode(knobs.sheen))
  material.sheenRoughness = 0.3
}
