import {color, float, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain} from '../lib/sampling.ts'
import PolishedLightingModel from './PolishedLightingModel.ts'

/** Polished imperial jadeite. Chromium stains a tangle of almost white crystals an emerald green, most intensely around the little knots of chromite. */
export default class JadeiteStoneMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      ior: 1.67,
      roughness: 0.1,
    })
    this.name = 'Imperial jadeite'
    const p = positionGeometry
    const pixel = stoneFootprint(p)
    // Uneven corridors of color through the block. The fine interlocking grains fray out the edges of the green.
    const bend = p.add(mx_noise_vec3(p.mul(1.05).add(9)).mul(0.26))
    const flow = vec3(bend.x.add(bend.y.mul(0.36)), bend.y.mul(0.46), bend.z.sub(bend.y.mul(0.58)))
    const felt = mx_fractal_noise_float(flow.mul(12).add(16), 3, 2.2, 0.56).mul(visibleDetail(pixel, 0.043))
    const stain = mx_fractal_noise_float(flow.mul(1.47).add(15), 4, 2.1, 0.53).add(felt.mul(0.14)).toVar()
    const cloud = mx_noise_float(flow.mul(3.9).add(7)).add(felt.mul(0.47))
    const milk = stain.smoothstep(0.37, 0.93).mul(cloud.smoothstep(-0.55, 0.58))
    const emerald = mix(color(0x07_70_50), color(0x36_C9_7A), stain.smoothstep(-0.82, 0.6))
    const ice = mix(emerald, color(0xBD_EF_CC), milk.mul(0.84))
    const moss = mx_noise_float(flow.mul(vec3(42, 16, 49))).add(felt.mul(0.48)).smoothstep(0.38, 0.68)
      .mul(stain.negate().smoothstep(0.08, 0.48)).mul(visibleDetail(pixel, 0.022))
    const grain = stoneGrain(p, pixel, 0.0038)
    const green = mix(ice, color(0x0B_24_21), moss.mul(0.67)).mul(grain.mul(0.14).add(felt.mul(0.13)).add(1))
    // Hair-fine healed fractures with a halo of milky crystals.
    const split = mx_noise_float(p.mul(vec3(1.3, 0.63, 1.1)).add(18)).add(mx_noise_float(p.mul(9)).mul(0.024))
    const halo = split.abs().smoothstep(0, 0.034).oneMinus()
    const silk = line(split, 0.0026).mul(0.32).add(halo.mul(0.071)).mul(cloud.smoothstep(-0.02, 0.49))
    this.colorNode = mix(green, color(0xAE_EC_BB), silk)
    // An almost glassy polish with a trace of orange peel where neighboring grains wear at different rates.
    this.roughnessNode = float(0.094).add(milk.mul(0.068)).add(moss.mul(0.1)).add(grain.mul(0.025))
    this.normalNode = heightNormal(grain.mul(0.000019).add(stoneGrain(p, pixel, 0.088, 4).mul(0.00046)))
  }

  override setupLightingModel() {
    return new PolishedLightingModel(0.55, color(0x7B_FF_96))
  }
}
