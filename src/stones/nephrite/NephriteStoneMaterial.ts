import {color, float, mix, mx_noise_vec3, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'
import TranslucentLightingModel from '../lib/TranslucentLightingModel.ts'

/** Celadon nephrite: a dense felt of interlocked mineral fibers, rubbed to a soft, waxy sheen. */
export default class NephriteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.29})
    this.name = 'Celadon nephrite'
    const p = positionGeometry
    const pixel = stoneFootprint(p).toVar()
    const flow = p.add(mx_noise_vec3(p.mul(2.2).add(6)).mul(0.19)).toVar()
    const body = unitNoise(flow.mul(vec3(1.95, 2.8, 2.3))).smoothstep(0.24, 0.78).toVar()
    const jade = mix(color(0x3C_6E_55), color(0xAA_C9_9D), body)
    // The thin gray-green fibers are bundled into soft, interlocking clouds, not straight veins.
    const yarn = vec3(flow.x.add(flow.y.mul(0.71)), flow.y.sub(flow.z.mul(0.34)), flow.z).mul(vec3(18, 5, 15))
    const cotton = unitNoise(yarn.add(21)).smoothstep(0.43, 0.76).mul(visibleDetail(pixel, 0.049)).toVar()
    const cloudy = mix(jade, color(0xD0_E0_BD), cotton.mul(0.31))
    const felt = stoneGrain(flow.mul(vec3(1, 0.44, 1.2)), pixel, 0.0045, 33).toVar()
    const chromite = unitNoise(p.mul(102).add(18)).smoothstep(0.74, 0.86)
      .mul(unitNoise(p.mul(6).add(13)).smoothstep(0.43, 0.86)).mul(visibleDetail(pixel, 0.007))
    this.colorNode = mix(cloudy.mul(felt.mul(0.08).add(1)), color(0x29_45_3C), chromite.mul(0.75))
    this.roughnessNode = float(0.218).add(cotton.mul(0.091)).add(body.oneMinus().mul(0.065)).add(felt.mul(0.035))
    this.normalNode = heightNormal(felt.mul(0.00004).add(cotton.mul(0.0001)))
  }

  override setupLightingModel() {
    return new TranslucentLightingModel(0.58, color(0x99_D2_98))
  }
}
