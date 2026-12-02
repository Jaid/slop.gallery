import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, luminance, mix, mx_noise_float, texture, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

/** A tarnished silver-gelatin print whose back coating throws a soft, displaced double of its highlights. */
export default class SpiritSilverCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A green-silver spirit photograph with mottled silvering and a faint second exposure that slips sideways under the glass.'
  override readonly strength = 0.68
  override readonly title = 'Spirit silver'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the faint second exposure moves and brightens as the viewer turns away from the face of the print',
      },
      {
        base: 'distance',
        description: 'the second exposure uses a broad sampling footprint; silver grain softens from afar',
      },
      {
        base: 'light',
        description: 'tarnish scatters light while the bare silver and the pane reflect it',
      },
      {
        base: 'texture',
        description: 'RGB beneath silvery highlights, with a soft displaced echo of the original luminance',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance: tone, map, position, uvPerMeter, view}: CanvasSurface) {
    const at = uv()
    const blur = uvPerMeter.mul(0.012).max(at.fwidth())
    const slide = view.xy.mul(0.034).add(vec2(0.009, -0.004)).mul(uvPerMeter)
    const echo = luminance(texture(map, at.sub(slide).clamp()).grad(vec2(blur.x, 0), vec2(0, blur.y)).rgb)
    const apparition = echo.sub(tone.mul(0.91)).max(0).mul(view.z.clamp().oneMinus().mul(1.42).add(0.49)).toVar('silverEcho')
    const oxidation = mx_noise_float(position.mul(vec2(22, 31))).add(mx_noise_float(position.mul(61)).mul(0.26).mul(fine(0.016))).smoothstep(-0.17, 0.49)
    const silver = tone.sqrt().mul(0.59).add(0.1).mul(oxidation.mul(-0.65).add(1)).toVar('spiritSilver')
    const grain = mx_noise_float(position.mul(430)).mul(fine(0.003))
    material.colorNode = mix(image.mul(vec3(0.72, 0.93, 0.85)), vec3(0.3, 0.58, 0.46).mul(tone), silver.mul(0.66)).add(vec3(0.37, 0.91, 0.69).mul(apparition))
    material.normalNode = heightNormal(grain.mul(0.00015).add(oxidation.mul(0.0009)))
    material.metalnessNode = silver.mul(0.81)
    material.roughnessNode = mix(float(0.19), float(0.51), oxidation)
    material.clearcoat = 0.32
    material.clearcoatRoughness = 0.18
  }
}
