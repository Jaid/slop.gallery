import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mx_noise_float, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the shell shows through: the material’s fields, or the proof editor’s sliders */
export type NacreKnobs = {
  /** how strongly the shell’s color shifts with the view, against what it was made with */
  play: Amount
  /** how much of the shell shows through the ink, against what it was made with */
  shell: Amount
}

const tau = 2 * Math.PI

/** Abalone shell under translucent ink: bands of nacre show through, sea green turning violet along their growth lines as the work turns. */
export default function paintNacre(material: MeshPhysicalNodeMaterial, {image, luminance, position, view}: CanvasSurface, knobs: NacreKnobs) {
  const play = amountNode(knobs.play)
  const shell = amountNode(knobs.shell)
  const growth = position.y.mul(6.3).add(position.x.mul(2.3)).add(mx_noise_float(position.mul(3.8)).mul(2.5)).add(mx_noise_float(position.mul(16)).mul(0.16)).toVar('nacreGrowth')
  const rings = growth.mul(tau).sin().mul(0.5).add(0.5)
  const lamellae = growth.mul(tau * 6).sin().mul(0.5).add(0.5)
  const pearl = vec3(0.9, 2.99, 4.65).add(growth.mul(1.6)).add(view.x.mul(6.3).add(view.y.mul(2.7)).mul(play)).cos().mul(0.38).add(0.62)
  // The shell shows most through the dark ink.
  const showing = rings.mul(0.18).add(0.13).mul(luminance.sqrt().oneMinus().mul(0.48).add(0.52)).mul(shell)
  material.colorNode = image.mul(shell.mul(-0.12).add(1)).add(pearl.mul(showing).mul(lamellae.mul(0.22).add(0.78)))
  material.normalNode = heightNormal(rings.mul(0.0026).add(lamellae.mul(0.00055)).mul(shell))
  material.roughness = 0.29
  material.metalness = 0.26
  material.iridescenceNode = play.mul(0.7).min(1)
  material.iridescenceThicknessNode = rings.mul(260).add(230)
  material.clearcoat = 0.26
  material.clearcoatRoughness = 0.28
}
