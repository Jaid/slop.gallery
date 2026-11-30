import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

const wirePitch = 0.0028
const chainPitch = 0.032
const tau = 2 * Math.PI

export default class CyanotypeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Cyanotype: Prussian blue sinks into laid paper, with fine wire marks in the wash and an uncoated brush margin.'
  override readonly strength = 0.97
  override readonly title = 'Cyanotype'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `laid lines fade at ${fades(wirePitch, this.scale)}; the brush edge softens over a pixel`,
      },
      {
        base: 'light',
        description: 'the matte sheet carries the shallow ribbing of the wire mold it dried on',
      },
      {
        base: 'texture',
        description: 'luminance controls the blue exposure, washing to undyed paper in the lights and outside the brushed emulsion',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, footprint, luminance, position, uvPerMeter}: CanvasSurface) {
    const wire = position.y.mul(tau / wirePitch)
    const chain = position.x.mul(tau / chainPitch)
    const laid = wire.cos().mul(fine(wirePitch))
    // The less frequent chain wires pinch the sheet into narrow vertical ribs.
    const ridge = chain.cos().mul(0.5).add(0.5)
    const chainDetail = fine(chainPitch / 6)
    const fibers = mx_noise_float(position.mul(vec2(260, 670))).mul(fine(0.0015))
    const paper = vec3(0.94, 0.91, 0.79).mul(laid.mul(0.035).add(fibers.mul(0.07)).add(1))
    const wash = mx_noise_float(position.mul(vec2(34, 65))).mul(fine(0.015))
    const exposure = luminance.sqrt().add(wash.mul(0.035)).add(laid.mul(0.016)).add(fibers.mul(0.035))
    const blue = mix(vec3(0.004, 0.016, 0.067), vec3(0.029, 0.245, 0.46), exposure.smoothstep(0.06, 0.64))
    const developed = mix(blue, paper, exposure.smoothstep(0.48, 0.95))
    // The brush stops short of the edge of the *image*, not of a turntable crop. Cap the bare margin on miniature prints.
    const inset = uv().min(uv().oneMinus()).div(uvPerMeter.mul(this.scale).min(3))
    // Horizontal brush passes: the tips of the bristles run out unevenly at either end, much farther than they stray past the sides of the swath.
    const bristles = mx_noise_float(position.mul(vec2(7, 310))).mul(fine(0.0032))
    const ends = mx_noise_float(position.mul(17)).mul(0.008).add(bristles.mul(0.009)).add(0.017)
    const sides = wash.mul(0.002).add(0.008)
    const coated = insideBy(ends.sub(inset.x).max(sides.sub(inset.y)), footprint.div(this.scale).max(0.001))
    material.colorNode = mix(paper, developed, coated)
    material.normalNode = slopeNormal(vec2(chain.sin().mul(ridge.pow(5)).mul(-0.13).mul(chainDetail), wire.sin().mul(-0.085).mul(fine(wirePitch))))
    material.roughness = 0.94
  }
}
