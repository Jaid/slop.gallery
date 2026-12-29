import {color, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain} from '../lib/sampling.ts'

/** Bath stone, a warm, fine oolitic limestone. Left dry and unpolished: at arm’s length the little round grains and the pinholes between them give way to an almost even honey color. */
export default class BathStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.84})
    this.name = 'Bath stone'
    const p = positionGeometry
    const pixel = stoneFootprint(p)
    // Iron stains the stone a little more along the bedding.
    const bed = p.y.add(p.x.mul(0.13)).sub(p.z.mul(0.21)).add(mx_noise_float(p.mul(1.4)).mul(0.09))
    const sand = vec3(p.x, bed.mul(2.8), p.z)
    const iron = mx_noise_float(sand.mul(1.1)).add(mx_noise_float(sand.mul(5)).mul(0.28))
    const stone = mix(color(0xF2_DB_B4), color(0xE2_BC_85), iron.smoothstep(-0.62, 0.83))
    const grit = stoneGrain(p, pixel, 0.009)
    const fine = visibleDetail(pixel, 0.0025)
    const roe = mx_noise_float(p.div(0.0025).add(6))
    const ooids = roe.abs().smoothstep(0.09, 0.22).sub(0.61).mul(fine)
    const grain = roe.mul(fine)
    const pores = grit.add(grain.mul(0.32)).smoothstep(0.36, 0.63).mul(visibleDetail(pixel, 0.006))
    this.colorNode = stone.mul(grit.mul(0.14).add(ooids.mul(0.105)).add(grain.mul(0.16)).sub(pores.mul(0.39)).add(1))
    this.normalNode = heightNormal(grain.mul(0.0001).add(ooids.mul(0.000051)).add(grit.mul(0.00022)).sub(pores.mul(0.00047)))
  }
}
