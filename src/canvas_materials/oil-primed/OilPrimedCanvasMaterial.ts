import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

/** Thin brushwork settles into an oil-primed weave, with fine grooves left by bundles of bristles. */
export default class OilPrimedCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Thin, satin oil paint on a warm woven ground, with overlapping brush passes and fine bristle pull marks.'
  override readonly strength = 0.55
  override readonly title = 'Brushwork on oil ground'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the weave and bristle ridges settle to their average before they can alias',
      },
      {
        base: 'light',
        description: 'brushed ridges catch satin highlights; the exposed ground stays matte',
      },
      {
        base: 'texture',
        description: 'the warm weave shows through the thinner, darker pigment',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    // Long, intermittent passes, each carrying shorter bristle tracks along it. A second direction shows through the gaps.
    const slant = position.x.add(position.y.mul(0.44))
    const along = position.y.sub(position.x.mul(0.44))
    const drift = mx_noise_float(position.mul(9)).mul(0.02)
    const stroke = vec2(slant.add(drift), along)
    const pass = mx_noise_float(stroke.mul(vec2(35, 10))).smoothstep(-0.34, 0.58).toVar('brushPass')
    const pull = mx_noise_float(stroke.mul(vec2(540, 16))).mul(fine(0.0034)).mul(pass)
    const crosspull = mx_noise_float(vec2(position.y.add(position.x.mul(0.32)), position.x).mul(vec2(330, 23))).mul(fine(0.0045)).mul(pass.oneMinus())
    const brushed = pull.add(crosspull)
    const threads = position.mul(vec2(280, 310)).mul(2 * Math.PI).cos()
    const weave = threads.x.mul(threads.y).mul(fine(0.0032))
    const bare = pass.oneMinus().mul(luminance.sqrt().oneMinus()).toVar('oilGround')
    const priming = bare.mul(weave.mul(0.1).add(0.075))
    material.colorNode = mix(image.mul(pass.mul(0.19).add(brushed.mul(0.23)).add(0.9)), vec3(0.49, 0.34, 0.19), priming.clamp())
    material.normalNode = heightNormal(pass.mul(0.00095).add(brushed.mul(0.00105)).add(weave.mul(bare).mul(0.00019)))
    material.roughnessNode = mix(float(0.7), float(0.36), pass)
    material.clearcoat = 0.16
    material.clearcoatRoughness = 0.33
  }
}
