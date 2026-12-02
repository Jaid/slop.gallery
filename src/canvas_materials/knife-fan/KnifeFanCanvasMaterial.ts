import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {luminance as luma, mix, mx_cell_noise_vec3, mx_noise_float, mx_noise_vec3, rotate, texture, uv, vec2, vec3, vec4} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class KnifeFanCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Heavy oil pivoted on the corner of a palette knife. Each stroke opens into a scored fan, with amber medium in its hollows and a curl of wet paint where the blade lifts.'
  override readonly strength = 0.7
  override readonly title = 'Palette-knife fans'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'fine blade scores merge into the broad planes and rolled lips of the swipes',
      },
      {
        base: 'light',
        description: 'millimeters of piled oil cast broad, glossy highlights over the lean underpainting',
      },
      {
        base: 'texture',
        description: 'denser pigment piles up in the bright passages of the picture; amber medium shows through between swipes',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, map, position, uvPerMeter}: CanvasSurface) {
    // The blade lays overlapping arcs into a wet bed, not isolated dabs on top of a dry image. Curl the bed before cutting the arcs so the hand sweeps in a different direction in every passage.
    const twist = mx_noise_vec3(position.mul(5.8)).xy.mul(0.047)
    // Guide the broad turns by the masses of light and dark in the painting, not by individual image texels. The blade rides up into the lights, leaving the darkest ground much leaner.
    const patch = uvPerMeter.mul(0.032).max(uv().fwidth())
    const tone = luma(texture(map, uv()).grad(vec2(patch.x, 0), vec2(0, patch.y)).rgb).sqrt()
    const bed = rotate(position.add(twist), 0.57).add(vec2(0, tone.mul(0.045))).div(vec2(0.081, 0.024))
    const row = bed.y.floor()
    const drag = mx_noise_float(position.mul(85)).mul(0.032)
    const scoreDetail = fine(0.0031)
    const blade = (course: Node<'float'>) => {
      const column = bed.x.add(mx_cell_noise_vec3(vec2(course, 3.8)).x)
      const seed = mx_cell_noise_vec3(vec2(column.floor(), course))
      const side = column.fract().mul(2).sub(1)
      const pressure = side.pow2().oneMinus()
      // A blade reaches 0.18–1 course below its heel. Thus the last stroke at any point belongs to one of just two courses. At each row boundary the incoming one already covers the old one completely.
      const inset = bed.y.sub(course).add(pressure.mul(seed.y.mul(0.32).add(0.45))).add(0.18).add(drag)
      const lip = inset.sub(0.13).abs().smoothstep(0.01, 0.13).oneMinus()
      const load = inset.smoothstep(0.05, 0.85).oneMinus()
      const score = inset.mul(2 * Math.PI * 0.024 / 0.0031).add(side.mul(1.8)).cos().mul(scoreDetail)
      const height = lip.mul(0.0026).add(load.mul(0.0016)).add(score.mul(0.00016)).mul(pressure.mul(0.55).add(0.45))
      return vec4(height, lip, side.mul(pressure), inset.smoothstep(0, 0.12))
    }
    const bottom = blade(row)
    const top = blade(row.add(1))
    const swipe = mix(bottom, top, top.w)
    const detail = fine(0.016).mul(tone.smoothstep(0.025, 0.44).mul(0.68).add(0.32))
    const lip = swipe.y.mul(detail)
    // A trace of color from farther around the arc folds into its lip. Thin spots reveal the oil between passes.
    const offset = rotate(vec2(swipe.z.mul(0.01), lip.mul(0.006)), -0.57)
    const pulled = texture(map, uv().sub(offset.mul(uvPerMeter)).clamp()).grad(uv().dFdx(), uv().dFdy()).rgb
    const oil = mix(image, pulled, detail.mul(0.54)).mul(lip.mul(0.16).add(0.96))
    material.colorNode = oil.add(vec3(0.009, 0.005, 0.001).mul(lip.oneMinus()))
    material.normalNode = heightNormal(swipe.x.mul(detail).mul(luminance.sqrt().mul(0.58).add(0.62)))
    material.roughnessNode = lip.mul(-0.15).add(0.47)
    material.clearcoat = 0.17
    material.clearcoatRoughness = 0.27
  }
}
