import type {Amount, CanvasSurface, ImageSize} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, luminance, mix, texture, uniform, uv} from 'three/tsl'
import {Vector2} from 'three/webgpu'

import {slopeNormal, textureSlope} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the paint stands: the material’s fields, or the proof editor’s sliders */
export type ImpastoKnobs = {
  /** how high the paint stands, against what it was made with */
  depth: Amount
  /** how wet the thick paint still shines, 0 for matte and 1 for its full gloss */
  gloss: Amount
}
/** the knife’s relief as the material reads it, so the proof editor can swap it for strokes of another size */
export type ImpastoRelief = {
  /** how thick the paint lies at a point of the relief, 0 to 1 */
  load: (at: Node<'vec2'>) => Node<'float'>
  /** how far apart the relief’s texels lie in UV, a uniform, so reliefs of every size share their pipeline */
  texel: Node<'vec2'>
}

/** Thick oil laid on with a palette knife: the relief’s ribbons of paint lighten the picture where it is thick, tilt the normal by their slope and the picture’s own, and shine where they are wet. */
export default function paintImpasto(material: MeshPhysicalNodeMaterial, {image, map, uvPerMeter}: CanvasSurface, relief: ImpastoRelief, knobs: ImpastoKnobs) {
  const depth = amountNode(knobs.depth)
  const gloss = amountNode(knobs.gloss)
  const load = relief.load(uv())
  // The paint stands 13 mm at its thickest and 2 mm more where the picture is light, sloped by the relief’s texels and the picture’s pixels, whose sizes are uniforms, so works and images of every size share their pipeline.
  const art = map.image as ImageSize
  const paintSlope = textureSlope(relief.load, relief.texel)
  const toneSlope = textureSlope(at => luminance(texture(map, at).rgb), uniform(new Vector2(1 / art.width, 1 / art.height)))
  material.colorNode = image.mul(load.mul(0.18).sub(0.1).mul(depth).add(1))
  material.normalNode = slopeNormal(paintSlope.mul(0.013).add(toneSlope.mul(0.002)).mul(uvPerMeter).mul(depth))
  material.roughnessNode = mix(float(0.71), float(0.19), load.mul(gloss))
  material.clearcoatNode = gloss.mul(0.22)
  material.clearcoatRoughness = 0.43
}
