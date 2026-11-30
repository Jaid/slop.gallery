import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {mx_noise_float, luminance as nodeLuminance, texture, uv, vec2} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'

/** Radius of the impression’s gradient sample at scale 1, in meters. */
export const impressionRadius = 0.006
/** Height difference between the deepest and highest tones, in meters at scale 1. */
export const impressionDepth = 0.009

/** A color print pressed into thick paper, the image itself becoming a shallow relief. */
export default class EmbossedCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Embossed paper: the image pressed into thick paper as a shallow relief, its raised lights and recessed shadows catching the room’s lamps.'
  override readonly strength = 1
  override readonly title = 'Embossed paper'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the impression reads the image over ${millimeters(impressionRadius * this.scale)} and fades at ${fades(impressionRadius * 2, this.scale)}; fine paper tooth fades sooner`,
      },
      {
        base: 'light',
        description: `a matte impression up to ${millimeters(impressionDepth * this.scale)} deep, with a fine paper tooth`,
      },
      {
        base: 'texture',
        description: 'RGB as printed ink; luminance shapes the raised and recessed paper',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter}: CanvasSurface) {
    const radius = impressionRadius * this.scale
    const step = uvPerMeter.mul(radius)
    // Keep the sampled impression at a physical scale, or a pixel from afar, whichever is larger.
    const area = step.mul(0.6).max(uv().fwidth())
    const sample = (at: Node<'vec2'>) => nodeLuminance(texture(map, at.clamp()).grad(vec2(area.x, 0), vec2(0, area.y)).rgb)
    const dx = vec2(step.x, 0)
    const dy = vec2(0, step.y)
    const slope = vec2(sample(uv().add(dx)).sub(sample(uv().sub(dx))), sample(uv().add(dy)).sub(sample(uv().sub(dy))))
      .mul(impressionDepth / (2 * impressionRadius)).mul(fine(impressionRadius * 2))
    // Small shallow fibers survive independently of the image’s relief.
    const grainStep = 0.001
    const grain = (at: Node<'vec2'>) => mx_noise_float(at.mul(vec2(110, 155)))
    const fiberSlope = vec2(grain(position.add(vec2(grainStep, 0))).sub(grain(position.sub(vec2(grainStep, 0)))), grain(position.add(vec2(0, grainStep))).sub(grain(position.sub(vec2(0, grainStep)))))
      .mul(0.00012 / (2 * grainStep)).mul(fine(0.008))
    material.colorNode = image
    material.normalNode = slopeNormal(slope.add(fiberSlope))
    material.roughness = 0.75
  }
}
