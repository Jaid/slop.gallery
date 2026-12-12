import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'
import {color, mx_noise_float} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the satin was finished: the material’s fields, or the proof editor’s sliders */
export type BarytaKnobs = {
  /** how strongly the silver glints, against what it was made with */
  glint: Amount
  /** how deep the satin’s pebbling is, against what it was made with */
  pebble: Amount
}

/** how large the pebbling is, in meters at scale 1 */
export const pebbleSize = 0.006

/** Satin baryta photographic paper: the print keeps its colors under a finely pebbled satin surface, over which a soft silver glint breaks, most of all in the dark ink. */
export default function paintBaryta(material: MeshPhysicalNodeMaterial, {fine, luminance, position}: CanvasSurface, knobs: BarytaKnobs) {
  const glint = amountNode(knobs.glint)
  const pebbling = mx_noise_float(position.mul(196)).mul(0.64).add(mx_noise_float(position.mul(307)).mul(0.36)).mul(fine(pebbleSize))
  material.normalNode = heightNormal(pebbling.mul(amountNode(knobs.pebble).mul(0.00052)))
  material.roughnessNode = pebbling.mul(0.12).add(0.38)
  // Silver shows in the dark ink, where the print holds most of it.
  material.metalnessNode = luminance.sqrt().oneMinus().mul(glint.mul(0.13)).min(1)
  material.sheenNode = color(hsl.integer(232, 17, 92)).mul(glint.mul(0.34))
  material.sheenRoughness = 0.52
  material.clearcoat = 0.28
  material.clearcoatRoughness = 0.38
}
