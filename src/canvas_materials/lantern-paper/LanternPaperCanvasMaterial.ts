import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_cell_noise_vec3, mx_noise_float, rotate, uv, vec2, vec3} from 'three/tsl'

import batShape from '#src/lib/materials/batShape.ts'
import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class LanternPaperCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A harvest lantern shade printed in translucent ink. Its accordion folds take the light in stripes; bats cut through the paper hems let candlelight out.'
  override readonly strength = 0.62
  override readonly title = 'Cut-paper lantern'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'individual fibers, pleats and bat perforations settle as their features get smaller than a pixel',
      },
      {
        base: 'light',
        description: 'soft light rakes the folds, with amber light showing through the paper and its punched hems',
      },
      {
        base: 'texture',
        description: 'dark ink blocks the light inside the shade while the image’s highlights transmit it',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, footprint, image, luminance, position, uvPerMeter}: CanvasSurface) {
    const phase = position.x.mul(2 * Math.PI / 0.045).add(position.y.mul(8).sin().mul(0.3))
    const fold = phase.sin().mul(4).clamp(-1, 1).mul(fine(0.018))
    material.normalNode = slopeNormal(vec2(fold.mul(0.19), 0))
    const fiber = mx_noise_float(position.mul(vec2(180, 680))).mul(fine(0.0025))
    // A row of hand-cut windows in the doubled paper at either hem. Beyond each silhouette the stock is opaque, not a hole in the mesh.
    const hem = uv().y.min(uv().y.oneMinus()).div(uvPerMeter.y)
    const row = uv().y.greaterThan(0.5).select(1, 0)
    // Cut only whole windows, even on a narrow portrait. Mirror the lower frieze rather than leaving half a bat at the paper’s edge.
    const columns = uvPerMeter.x.mul(0.095).reciprocal().floor().max(1)
    const column = uv().x.mul(columns)
    const spacing = columns.mul(uvPerMeter.x).reciprocal()
    const seed = mx_cell_noise_vec3(vec2(column.floor(), row))
    const halfSpan = seed.x.mul(0.009).add(0.025).min(spacing.mul(0.34))
    const p = rotate(vec2(column.fract().sub(0.5).mul(spacing), hem.sub(0.045)), seed.y.sub(0.5).mul(0.45)).div(halfSpan)
    const opening = batShape(p, seed.z.mul(0.95).sub(0.25)).body.mul(halfSpan)
    const cut = opening.div(footprint.max(0.0001)).add(0.5).clamp().mul(fine(0.012))
    const halo = opening.smoothstep(-0.004, 0).mul(0.095).mul(fine(0.012))
    const band = hem.smoothstep(0.066, 0.07).oneMinus()
    const ink = image.mul(vec3(1.04, 0.85, 0.7)).mul(fiber.mul(0.24).add(1)).mul(band.mul(-0.45).add(1))
    material.colorNode = mix(ink, vec3(0.49, 0.19, 0.021), cut)
    const transmitted = luminance.sqrt().mul(phase.cos().mul(0.08).mul(fine(0.045)).add(0.23)).mul(band.mul(-0.65).add(1))
    material.emissiveNode = vec3(1, 0.32, 0.042).mul(transmitted.add(halo).add(cut.mul(0.86)))
    material.roughness = 0.87
  }
}
