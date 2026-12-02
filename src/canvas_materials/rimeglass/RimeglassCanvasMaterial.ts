import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, rotate, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'
import {frostColors} from '#src/lib/materials/frostColors.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import pigmentPatch from '../lib/pigmentPatch.ts'

/** Spacing of the crystal spines and their finest offshoots, in meters. */
const spinePitch = 0.097
const needlePitch = 0.0039
/** A sheaf of ice needles in a bent crystal plane. Branches leave the spine at a slant, sharing the same axes within a grain of ice. Shorter needles fill the gaps between branches near their roots. */
function fern(point: Node<'vec2'>, detail: Node<'float'>) {
  const spine = point.x.add(point.y.mul(13).sin().mul(0.021))
  const strip = spine.div(spinePitch).add(0.5)
  const across = strip.fract().sub(0.5).abs().mul(spinePitch)
  const seed = mx_cell_noise_vec3(vec2(strip.floor(), 9))
  const root = point.y.sub(across.mul(seed.x.mul(0.8).add(0.95))).sub(across.mul(across).mul(5.4))
  const step = seed.y.mul(0.007).add(0.007)
  const bud = root.div(step).add(seed.z).add(0.5)
  const blade = mx_cell_noise_vec3(vec2(strip.floor(), bud.floor()))
  const reach = across.div(blade.x.mul(0.032).add(0.014)).oneMinus().clamp()
  const rib = bud.fract().sub(0.5).abs()
  const barb = rib.smoothstep(0, reach.mul(0.22).add(0.04)).oneMinus()
  // Short offshoots on each barb, not another set of parallel teeth. Their envelope ends before the next bud takes over.
  const pinnae = across.add(rib.mul(step).mul(1.7)).mul(2 * Math.PI / needlePitch).cos().mul(0.5).add(0.5).pow(3)
  const plume = barb.add(pinnae.mul(detail).mul(0.5)).mul(rib.smoothstep(0.24, 0.48).oneMinus())
  return reach.mul(plume).add(across.smoothstep(0, 0.0017).oneMinus().mul(0.8))
}

export default class RimeglassCanvasMaterial extends CanvasMaterial {
  override readonly description = 'The picture behind a cold pane. Fans of ice needles feather across misted patches; clear pools between them still show the ink in focus.'
  override readonly strength = 0.55
  override readonly title = 'Rimeglass'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'ice needles merge into their feathery fans, then into cloudy glass',
      },
      {
        base: 'light',
        description: 'raised, faceted ice scattered over a smooth, reflective pane',
      },
      {
        base: 'texture',
        description: 'sharp ink under the clear glass and softened color under the frost',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    const {fine, image, position, uvPerMeter} = surface
    // More frost near cold edges, but no rectangular border: patches can freeze or thaw anywhere on the pane.
    const inset = uv().min(uv().oneMinus()).div(uvPerMeter)
    const field = mx_noise_float(position.mul(4.2)).add(mx_noise_float(position.mul(13.6)).mul(0.29))
    const granules = mx_noise_float(position.mul(170)).mul(fine(0.006))
    const chill = field.add(granules.mul(0.09)).add(inset.x.min(inset.y).smoothstep(0, 0.14).oneMinus().mul(0.39)).smoothstep(-0.08, 0.58)
    const bent = position.add(vec2(field, mx_noise_float(position.mul(5.2).add(4))).mul(0.041))
    const detail = fine(needlePitch)
    const fans = mix(fern(rotate(bent, 0.62), detail), fern(rotate(bent, -0.91), detail), field.smoothstep(-0.13, 0.17))
    const rime = chill.mul(mix(float(0.18), fans, fine(0.013))).clamp()
    const ground = pigmentPatch(surface, 0.009).rgb
    const ink = mix(image, ground.mul(vec3(0.82, 0.94, 1)), chill.mul(0.72))
    material.colorNode = mix(ink, color(frostColors.glow), chill.mul(0.025).add(rime.mul(0.62)))
    material.normalNode = heightNormal(rime.mul(0.0021).add(chill.mul(granules).mul(0.00044)))
    material.roughnessNode = rime.mul(0.52).add(0.17)
    material.clearcoatNode = rime.oneMinus().mul(0.54)
    material.clearcoatRoughness = 0.17
  }
}
