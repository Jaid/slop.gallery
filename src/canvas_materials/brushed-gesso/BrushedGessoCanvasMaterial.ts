import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const tau = Math.PI * 2

/** Matte chalk primer brushed over canvas, with stretched bristle tracks and a weave visible between them. */
export default class BrushedGessoCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Matte, hand-brushed chalk gesso with long dry-brush tracks and a fine canvas weave peeking through.'
  override readonly strength = 0.39
  override readonly title = 'Brushed gesso'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'weave and fine bristle grooves fade before they become subpixel',
      },
      {
        base: 'light',
        description: 'soft cloth sheen in thin passages and a matte, chalky surface where the brush left more primer',
      },
      {
        base: 'texture',
        description: 'RGB as painted; pale gesso flecks show most against the shadows',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    const stroke = vec2(position.dot(vec2(0.896, 0.444)), position.dot(vec2(-0.444, 0.896))).toVar()
    const swath = mx_noise_float(stroke.mul(vec2(5.6, 33))).smoothstep(-0.34, 0.42).toVar()
    const brush = mx_noise_float(stroke.mul(vec2(17, 170))).smoothstep(-0.25, 0.37).mul(fine(0.0065)).toVar()
    const u = position.x.div(0.0028).toVar()
    const v = position.y.div(0.0033).toVar()
    const warp = u.mul(tau).cos().mul(u.fwidth().smoothstep(0.19, 0.46).oneMinus())
    const weft = v.mul(tau).cos().mul(v.fwidth().smoothstep(0.19, 0.46).oneMinus())
    const cloth = warp.add(weft).mul(0.22).add(warp.mul(weft).mul(0.12)).mul(swath.mul(-0.65).add(1)).toVar()
    const chalk = swath.mul(0.36).add(brush.mul(0.58)).mul(luminance.smoothstep(0.05, 0.51).oneMinus()).toVar()
    material.colorNode = mix(image.mul(cloth.mul(0.22).add(0.96).min(1)), vec3(0.8, 0.74, 0.66), chalk.mul(0.105))
    material.normalNode = heightNormal(cloth.mul(0.00017).add(brush.mul(0.00047)).add(swath.mul(0.00027)))
    material.roughnessNode = swath.mul(0.28).add(0.65)
    material.sheenNode = vec3(0.27, 0.23, 0.18).mul(swath.oneMinus())
    material.sheenRoughness = 0.63
  }
}
