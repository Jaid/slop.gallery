import {color, float, mix, mx_noise_float, mx_noise_vec3, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom, cellSeed, voronoiCell} from '../lib/cells.ts'
import {periodicBand, stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'
import TranslucentLightingModel from '../lib/TranslucentLightingModel.ts'

/** Carnelian agate. A honey-orange chalcedony colored by iron oxides, with ivory fortification bands around pools of clear apricot. */
export default class CarnelianStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.19})
    this.name = 'Carnelian agate'
    const p = positionGeometry
    const pixel = stoneFootprint(p)
    const drift = mx_noise_vec3(p.mul(0.82).add(21))
    const lattice = p.mul(vec3(0.49, 0.78, 0.53)).add(drift.mul(0.39)).add(mx_noise_vec3(p.mul(2.8)).mul(0.054)).add(vec3(0.5, 0.21, -0.5))
    const cavity = voronoiCell(lattice).toVar()
    const history = cellRandom(cavity.xyz, 3)
    const local = lattice.sub(cellSeed(cavity.xyz))
    // Silica grows in from the walls. In some pockets a pool at the bottom leaves a series of level lines that cut the others short.
    const floor = local.dot(vec3(-0.45, 0.89, 0.15)).add(history.y.mul(0.83).add(0.12))
    const stipple = stoneGrain(p, pixel, 0.036, 23)
    const corrugation = mx_noise_float(p.mul(8.7)).mul(0.005).add(stipple.mul(0.0014))
    const depth = cavity.w.min(floor).add(corrugation).toVar()
    const banded = depth.smoothstep(0.014, 0.073).mul(depth.smoothstep(0.162, 0.26).oneMinus())
    // The ribbons sometimes split into fine lace, sometimes melt back into clear carnelian.
    const phase = depth.mul(history.z.mul(9).add(11)).add(depth.mul(47).sin().mul(0.134)).add(history.x.mul(7)).toVar()
    const width = phase.fwidth()
    const cream = periodicBand(phase, 0.15, width.max(0.17))
    const iron = periodicBand(phase.add(0.137), 0.061, width.max(0.087))
    const lace = periodicBand(phase.mul(6.2), 0.17, width.mul(6.2))
    const veil = phase.mul(Math.PI * 2).sin().mul(visibleDetail(width, 1))
    const cloud = unitNoise(p.add(drift.mul(0.34)).mul(2.2).add(12))
    const flame = drift.y.mul(0.49).add(cloud).add(veil.mul(banded).mul(0.09))
    const base = mix(color(0xF4_77_30), color(0xFF_B6_59), flame.smoothstep(0.08, 0.85))
    const apricot = mix(base, color(0xFF_81_64), drift.x.smoothstep(-0.04, 0.54))
    const sard = mix(apricot, color(0xCC_3D_18), iron.mul(0.39).mul(banded))
    const ivory = cream.mul(0.37).add(lace.mul(0.14)).mul(banded)
    const layers = mix(sard, color(0xFF_E1_B4), ivory)
    // Iron-rich fractures in the first, cloudy skin of each pocket.
    const sugar = stoneGrain(p, pixel, 0.0028)
    const dust = stoneGrain(p, pixel, 0.016, 14)
    const seam = line(cavity.w.add(dust.mul(0.002)), 0.0013).mul(cloud.smoothstep(0.45, 0.88))
    const bloom = drift.x.add(stipple).add(dust.mul(0.5)).add(sugar.mul(0.35)).smoothstep(0.51, 0.89)
    const flecks = bloom.mul(cavity.w.smoothstep(0.01, 0.092).oneMinus())
    const grain = sugar.mul(0.14).add(dust.mul(0.089)).add(stipple.mul(0.05))
    this.colorNode = mix(layers, color(0xA8_39_1C), seam.max(flecks).mul(0.68)).mul(grain.add(1))
    this.roughnessNode = float(0.18).add(cloud.mul(0.06)).add(iron.mul(banded).mul(0.11)).add(seam.mul(0.14))
    this.normalNode = heightNormal(sugar.mul(0.000018).add(dust.mul(0.000034)).sub(seam.mul(0.00011)))
  }

  override setupLightingModel() {
    return new TranslucentLightingModel(0.53, color(0xFF_9D_53))
  }
}
