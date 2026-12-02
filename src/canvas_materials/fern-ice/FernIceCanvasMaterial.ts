import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {mix, mx_cell_noise_vec3, mx_noise_float, mx_noise_vec3, rotate, texture, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class FernIceCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A cold window over the print: feathered plumes of white ice gather near the rebate and grow across patches of clear blue glass.'
  override readonly strength = 0.62
  override readonly title = 'Fern ice'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the spines and branches soften into mist as the crystals shrink',
      },
      {
        base: 'light',
        description: 'matte white rime breaks up the sharp reflection of the clear pane',
      },
      {
        base: 'texture',
        description: 'the image shows through blue glass, less clearly where ice has nucleated at its edges',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter}: CanvasSurface) {
    const edges = uv().min(uv().oneMinus()).div(uvPerMeter)
    const rim = edges.x.min(edges.y).smoothstep(0, 0.16).oneMinus()
    const weather = mx_noise_float(position.mul(6)).add(rim.mul(0.94)).smoothstep(-0.15, 0.75)
    // Ice grows in sheaves, not as stamps. Along each bent spine opposing rows of barbs sweep toward the tip. Their finer needles are scored at a second angle. Adjacent sheaves meet at a soft, ragged frost line.
    const plume = (at: Node<'vec2'>, width: number) => {
      const lane = at.x.div(width)
      const seed = mx_cell_noise_vec3(vec2(lane.floor(), 0.3))
      const along = at.y.div(width)
      const sway = along.mul(1.7).add(seed.x.mul(12)).sin()
      const side = lane.fract().sub(0.5).mul(2).add(sway.mul(0.18)).abs()
      const root = along.sub(side.mul(side.mul(0.26).add(0.79))).add(seed.y.mul(7))
      const branch = root.mul(7).fract().sub(0.5).abs()
      const barb = branch.smoothstep(0.04, 0.42).oneMinus().mul(fine(width * 0.06))
      const needles = side.mul(140).sub(branch.mul(5)).cos().mul(fine(width * 0.02))
      const spread = side.add(branch.mul(0.2)).smoothstep(0.29, 0.8).oneMinus()
      const spine = side.smoothstep(0.008, 0.045).oneMinus()
      return spread.mul(barb.mul(0.55).add(needles.mul(0.09)).add(0.19).max(spine))
    }
    const warp = mx_noise_vec3(position.mul(6.5)).xy.mul(0.058)
    const growth = rotate(position.add(warp), 0.39)
    const ferns = plume(growth, 0.081).max(plume(rotate(growth, -0.91), 0.047).mul(0.65)).mul(weather)
    // The pane is still transparent: only the cloudy patches scatter the light of nearby ink, over at most 5 mm of the print.
    const blur = uvPerMeter.mul(weather.mul(0.005)).max(uv().fwidth())
    const refracted = uv().add(warp.mul(ferns.mul(0.12)).mul(uvPerMeter)).clamp()
    const behind = texture(map, refracted).grad(vec2(blur.x, 0), vec2(0, blur.y)).rgb
    const mist = weather.mul(0.066).add(ferns.mul(0.85))
    material.colorNode = mix(mix(image, behind, weather).mul(vec3(0.83, 0.93, 1)), vec3(0.67, 0.88, 1), mist)
    material.normalNode = heightNormal(ferns.mul(0.0007))
    material.roughnessNode = mist.mul(0.67).add(0.17)
    material.ior = 1.31
  }
}
