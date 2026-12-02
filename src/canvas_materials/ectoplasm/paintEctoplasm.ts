import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionLocal, time, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how haunted the plate is: the material’s fields */
export type EctoplasmKnobs = {
  /** how far the image turns into its ghostly negative where the plate is seen at a slant, from not at all at 0 to wholly at 1 */
  ghost: Amount
  /** how thick the veils of ectoplasm drift over the plate, from none at 0 to a milky shroud at 1 */
  veil: Amount
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** how large the veils’ billows are, in meters */
export const billowSize = 0.22
/** how fast the veils rise, in meters per second, and how fast their billows churn */
export const riseSpeed = 0.011
const churn = 0.05
/** how wide the tarnish halo along the plate’s edges is, in meters */
export const haloWidth = 0.09
/** how far the silver tones the image toward its gray */
const silvering = 0.6
/** how far apart the polishing scratches lie, in meters */
export const scratchSpacing = 0.0004

/**
 * A spirit photograph on a silvered plate, like a daguerreotype: its silver mirror, toned toward gray and finely scratched by polishing, shows the image head-on, while seen at a slant the image turns into its own negative, a ghostly mint, as daguerreotypes do. Veils of ectoplasm rise slowly over it in wisps, and a halo of tarnish creeps in from its edges in thin-film colors.
 *
 * The wisps are the thin ridges of smoke warped by itself, which drift up and churn by the clock, so each work’s veils move on their own; they are a milky, silky film over the plate, rather than light of their own, so they show only as the room lights them.
 */
export default function paintEctoplasm(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position, uvPerMeter, view}: CanvasSurface, knobs: EctoplasmKnobs) {
  // The silver tones the image toward its own gray, as a plate holds no colors of its own.
  const silvered = mix(image, color(hsl.integer(95, 8, 100)).mul(luminance), silvering)
  // Seen at a slant, the plate mirrors the dark room, and the image turns into its negative.
  const slant = view.xy.length().smoothstep(0.2, 0.7).toVar('ectoplasmSlant')
  const negative = color(hsl.integer(156, 75, 86)).mul(luminance.oneMinus().pow(1.6))
  const plate = mix(silvered, negative, slant.mul(amountNode(knobs.ghost)))
  // Hairline scratches from polishing the silver, which fade out before they could shimmer.
  const scratches = mx_noise_float(position.mul(vec2(90, 2600))).abs().smoothstep(0.04, 0).mul(fine(scratchSpacing))
  // Wisps rising and churning, thickest where the smoke folds into a ridge.
  const rising = position.div(billowSize).sub(vec2(0, time.mul(riseSpeed / billowSize)))
  const curl = smoke(rising, time.mul(churn)).toVar('ectoplasmSmoke')
  const wisps = curl.abs().smoothstep(0.2, 0).mul(0.4).add(curl.smoothstep(0, 0.5).mul(0.65))
  const fade = smoke(position.div(billowSize * 2.5).add(17), time.mul(churn * 0.4)).smoothstep(-0.3, 0.25)
  const veil = wisps.mul(fade).mul(amountNode(knobs.veil)).clamp().toVar('ectoplasmVeil')
  // Tarnish creeps in from the edges, a little unevenly.
  const halfExtent = vec2(0.5).div(uvPerMeter)
  const edge = halfExtent.sub(positionLocal.xy.abs())
  const inset = edge.x.min(edge.y).add(mx_noise_float(position.mul(9)).mul(haloWidth * 0.3))
  const tarnish = inset.smoothstep(haloWidth, 0).toVar('ectoplasmTarnish')
  material.colorNode = mix(plate.mul(tarnish.mul(-0.45).add(1)), color(hsl.integer(160, 22, 92)), veil.mul(0.7))
  material.metalnessNode = slant.mul(0.35).add(0.12).mul(veil.oneMinus())
  material.roughnessNode = mix(float(0.22), float(0.55), veil)
  material.normalNode = heightNormal(curl.mul(veil).mul(0.0004).add(scratches.mul(0.000004)))
  material.sheenNode = veil.mul(0.9)
  material.sheenColor.set(hsl.integer(156, 45, 90))
  material.sheenRoughness = 0.5
  material.iridescenceNode = tarnish
  material.iridescenceThicknessNode = tarnish.mul(380).add(mx_noise_float(position.mul(14)).mul(80)).add(180)
  material.clearcoat = 0.3
  material.clearcoatRoughness = 0.18
}

/** Noise warped by noise, the way smoke curls on itself: billows `billowSize` wide churning over time. */
function smoke(at: Vec2, drift: Float) {
  const warp = vec2(mx_noise_float(at.mul(1.3).add(vec2(drift, 3.1))), mx_noise_float(at.mul(1.3).add(vec2(7.7, drift.negate()))))
  return mx_noise_float(at.add(warp.mul(0.9))).mul(0.65).add(mx_noise_float(at.mul(2.6).add(warp.mul(1.4))).mul(0.35))
}
