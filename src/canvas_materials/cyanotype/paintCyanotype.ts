import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy} from '#src/lib/materials/filters.ts'

/** the nominal width of uncoated paper around the image at scale 1, in meters */
export const margin = 0.018

/** The material’s settings, also accepted as live uniforms by the painter. */
export type CyanotypeKnobs = {
  exposure: Amount
  scale: Amount
  tooth: Amount
}

export default function paintCyanotype(material: MeshPhysicalNodeMaterial, {fine, luminance, position, uvPerMeter}: CanvasSurface, {exposure, scale, tooth}: CyanotypeKnobs) {
  // Distances to the edges of the whole image, including on a cropped turntable. Cap each margin at 6% so the brush leaves a picture even on a narrow strip.
  const inset = uv().min(uv().oneMinus()).div(uvPerMeter.mul(margin).mul(scale).min(0.06))
  const bristles = vec2(mx_noise_float(position.mul(vec2(18, 310))), mx_noise_float(position.mul(vec2(310, 18)))).mul(fine(1 / 310)).mul(0.42)
  const waviness = mx_noise_float(position.mul(31)).mul(fine(1 / 31)).mul(0.32)
  const reach = inset.sub(bristles).sub(waviness).sub(1)
  const edge = reach.x.min(reach.y)
  const coated = insideBy(edge.negate(), edge.fwidth().max(0.12))
  // A bead of sensitizer dries just inside the brush mark. The tooth takes up the solution unevenly, not a layer of white noise laid over the finished print.
  const pooling = edge.smoothstep(0, 0.32).oneMinus().mul(0.24).add(1)
  const pulp = mx_noise_float(position.mul(vec2(285, 620))).mul(fine(1 / 620)).mul(tooth)
  const wash = mx_noise_float(position.mul(vec2(7, 27))).mul(fine(1 / 27))
  const exposureTone = luminance.clamp().sqrt().smoothstep(0.01, 0.95).oneMinus()
  const density = exposureTone.mul(exposure).mul(coated).mul(pooling).mul(wash.mul(0.13).add(pulp.mul(0.24)).add(1))
  // Increasing pigment absorbs the red first, then the green: a continuous exposure scale from linen white through cornflower to midnight blue.
  const paper = vec3(0.93, 0.89, 0.77).mul(pulp.mul(0.07).add(1))
  material.colorNode = paper.mul(vec3(-5.9, -3.55, -1.83).mul(density).exp())
  material.normalNode = heightNormal(pulp.mul(0.0001).mul(scale))
  material.roughness = 0.98
}
