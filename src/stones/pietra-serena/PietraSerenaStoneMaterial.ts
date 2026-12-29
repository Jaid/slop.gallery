import {color, float, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain} from '../lib/sampling.ts'

/** Pietra serena, the cool blue-gray sandstone of Florence. Honed, not polished. Only the occasional streak of silt breaks up the big, quiet planes. */
export default class PietraSerenaStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.52})
    this.name = 'Pietra serena'
    const p = positionGeometry
    const pixel = stoneFootprint(p)
    const level = p.dot(vec3(-0.23, 1, 0.24)).add(mx_noise_float(p.mul(0.82)).mul(0.16))
    const bed = vec3(p.x, level, p.z)
    const wash = mx_noise_float(bed.mul(vec3(1.85, 5.2, 1.91)).add(17))
    const silt = mx_noise_float(bed.mul(vec3(2.4, 41, 2.5)).add(4)).smoothstep(0.19, 0.62)
      .mul(wash.smoothstep(-0.18, 0.4)).mul(visibleDetail(pixel, 0.024))
    const stone = mix(color(0xA1_B7_D1), color(0xB9_C7_D1), wash.smoothstep(-0.68, 0.68))
    // Coarser, dark grains and little scales of mica among the fine quartz sand.
    const grit = stoneGrain(p, pixel, 0.027, 7)
    const chips = stoneGrain(p, pixel, 0.01, 11)
    const dark = chips.negate().smoothstep(0.43, 0.68)
    const sand = stoneGrain(p, pixel, 0.0032)
    const mica = sand.smoothstep(0.35, 0.58)
    const meal = grit.mul(0.12).add(chips.mul(0.18)).add(sand.mul(0.22))
    this.colorNode = stone.mul(float(1).add(meal).sub(dark.mul(0.27)).sub(silt.mul(0.24)).add(mica.mul(0.32)))
    this.roughnessNode = float(0.52).sub(mica.mul(0.24))
    this.normalNode = heightNormal(chips.mul(0.0003).add(sand.mul(0.00014)).sub(silt.mul(0.00038)))
  }
}
