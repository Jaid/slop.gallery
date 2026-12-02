import type {AlbedoOverride} from '#src/lib/rendering/AlbedoRenderPipeline.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mx_noise_float, texture, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const ior = 1.49
const thickness = 0.012

/** An uncolored slab of polished crystal bonded to the original print. */
export default class ClearCrystalCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Clear, uncolored crystal over the original print, with a ground bevel, faint polishing waves and a reflection at a slant.'
  override readonly strength = 0.8
  override readonly title = 'Clear crystal'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the image shifts slightly through the slab at a slant, without tinting',
      },
      {
        base: 'distance',
        description: 'the thin bevel softens before it falls below a pixel',
      },
      {
        base: 'light',
        description: 'a crisp reflection on polished crystal, strongest on the ground bevel',
      },
      {
        base: 'texture',
        description: 'the original RGB shows through without taking on the room’s diffuse lighting',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter, view}: CanvasSurface) {
    const at = uv()
    const edges = at.min(at.oneMinus()).div(uvPerMeter)
    // Only the original glass edge is beveled; a turntable crop can cut through it.
    const width = uvPerMeter.x.max(uvPerMeter.y).reciprocal().mul(0.12).min(0.01)
    const bevel = edges.div(width).smoothstep(0.06, 1).oneMinus().mul(fine(0.01))
    const rim = bevel.x.max(bevel.y).toVar('crystalRim')
    const prism = bevel.mul(at.sub(0.5).sign()).mul(width).mul(0.45).mul(uvPerMeter)
    const cosine = view.z.clamp()
    // Snell’s law: a parallel slab displaces the image behind it by thickness × tan(refracted angle).
    const refractedZ = float(1).sub(float(1).sub(cosine.pow2()).div(ior * ior)).sqrt()
    const slide = view.xy.mul(thickness / ior).div(refractedZ).mul(uvPerMeter)
    const fresnel = cosine.oneMinus().pow(5)
    // The print under the glass stays unlit; the black dielectric adds reflection, not another diffuse image.
    material.emissiveNode = texture(map, at.sub(slide).sub(prism).clamp()).rgb.mul(fresnel.mul(-0.58).add(1)).add(vec3(0.24, 0.29, 0.32).mul(rim).mul(cosine.mul(-0.37).add(0.53)))
    material.color.set(0)
    // Albedo inspection shows the original print, without making the artwork see-through to sightline queries.
    Object.assign(material, {albedoColorNode: image} satisfies AlbedoOverride)
    material.normalNode = heightNormal(mx_noise_float(position.mul(vec2(9, 15))).mul(0.00125).sub(rim.mul(width).mul(0.39)))
    material.ior = ior
    material.roughnessNode = rim.mul(0.12).add(0.085)
  }
}
