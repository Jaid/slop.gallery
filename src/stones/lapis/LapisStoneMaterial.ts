import {color, float, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {boxDistance, randomTurn} from '../lib/crystals.ts'
import {inclusionCell, stoneFootprint, stoneGrain} from '../lib/stoneField.ts'

/** Polished lapis: opaque lazurite with ragged calcite lenses and clustered, flush grains of metallic pyrite. */
export default class LapisStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.3})
    this.name = 'Lapis lazuli'
    const p = positionGeometry
    const footprint = stoneFootprint()
    const warped = p.add(mx_noise_vec3(p.mul(3.2)).mul(0.11)).toVar()
    const clouds = mx_fractal_noise_float(warped.mul(4.5).add(6), 3, 2.2, 0.53).toVar()
    const grain = stoneGrain(p.add(2), footprint, 0.009)
    const blue = mix(color(0x10_28_58), color(0x25_4E_BC), clouds.smoothstep(-0.49, 0.51))
    const lazurite = mix(blue, color(0x25_24_47), mx_noise_float(warped.mul(8).add(13)).smoothstep(0.28, 0.67).mul(0.65))
      .mul(grain.mul(0.19).add(1))
    // Calcite occurs in pinching lenses, with fine blue islands breaking up the edges.
    const field = mx_noise_float(warped.mul(vec3(2.4, 8, 3.2)).add(3)).add(mx_noise_float(p.mul(27)).mul(0.22)).toVar()
    const seam = mx_noise_float(warped.mul(vec3(1.8, 3.9, 2.3)).add(31)).add(mx_noise_float(p.mul(14)).mul(0.06)).toVar()
    const seamPixel = seam.fwidth().max(0.00001)
    const seamWidth = seamPixel.div(footprint.max(0.00001)).mul(0.0023)
    const thread = insideBy(seam.abs().sub(seamWidth), seamPixel).mul(seamWidth.mul(2).div(seamPixel).min(1))
    const calcite = field.smoothstep(0.26, 0.64).max(thread.mul(0.62)).mul(clouds.smoothstep(-0.38, 0.2)).toVar()
    const matrix = mix(lazurite, mix(color(0x89_9A_A7), color(0xCF_D1_C1), grain.mul(0.55).add(0.58).clamp()), calcite)
    // 2–20 mm angular grains. The selection threshold makes pockets of grains rather than uniform gold confetti.
    const spacing = 0.028
    const cell = inclusionCell(p.div(spacing), 0.18, 21)
    const local = randomTurn(cell.offset, vec3(cell.traits.y, cell.traits.z, cell.traits.x))
    const size = cell.traits.y.pow(1.25).mul(0.15).add(0.11)
    const crystal = boxDistance(local, vec3(size, size.mul(0.65), size.mul(0.82)))
    const cluster = mx_noise_float(warped.mul(11).add(7)).smoothstep(-0.32, 0.49)
    const density = cluster.pow2().mul(0.65).add(calcite.mul(0.14)).add(0.045)
    const pyrite = insideBy(crystal, footprint.div(spacing).min(0.065)).mul(cell.traits.x.lessThan(density).toFloat())
      .mul(visibleDetail(footprint, spacing * 0.79)).toVar()
    const brass = mix(color(0xC7_8D_42), color(0xF5_D7_84), cell.traits.z)
    this.colorNode = mix(matrix, brass, pyrite)
    this.metalnessNode = pyrite.mul(0.81)
    this.roughnessNode = mix(float(0.27).add(calcite.mul(0.15)).add(grain.mul(0.04)), float(0.29), pyrite)
    this.normalNode = heightNormal(grain.mul(0.00006).sub(calcite.mul(0.00009)).add(pyrite.mul(0.00002)))
  }
}
