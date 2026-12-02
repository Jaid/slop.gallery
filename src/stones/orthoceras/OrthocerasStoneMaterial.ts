import {color, float, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'
import {orthocones} from './orthocones.ts'

/** Black Moroccan fossil limestone. Cutting its buried straight nautiloids reveals rings, arcs and tapered ladders of calcite chambers. */
export default class OrthocerasStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.32})
    this.name = 'Orthoceras limestone'
    const p = positionGeometry
    const pixel = stoneFootprint(p).toVar()
    const bed = vec3(p.x, p.y.add(p.z.mul(0.16)).sub(p.x.mul(0.1)), p.z).toVar()
    const silt = unitNoise(bed.mul(vec3(1.3, 10.1, 1.5)).add(21)).toVar()
    const fissure = mx_noise_float(bed.mul(vec3(0.8, 4.1, 1.65)).add(3)).add(stoneGrain(p, pixel, 0.054).mul(0.13))
    const seams = line(fissure, 0.012).mul(unitNoise(bed.mul(3.3).add(50)).smoothstep(0.42, 0.73)).toVar()
    const grit = stoneGrain(p, pixel, 0.0048, 32).toVar()
    // Ivory-colored shell debris clumps in the limier beds.
    const rubble = unitNoise(bed.mul(vec3(48, 96, 62)).add(11)).smoothstep(0.68, 0.84).mul(visibleDetail(pixel, 0.015))
      .mul(silt.smoothstep(0.45, 0.71)).toVar()
    const micrite = mix(color(0x36_3B_46), color(0x62_5B_53), silt.smoothstep(0.24, 0.8)).mul(grit.mul(0.2).add(1))
    const host = mix(mix(micrite, color(0x7F_73_65), seams.mul(0.42)), color(0xB3_AC_94), rubble.mul(0.57))
    const {calcite, shell, tint, wall} = orthocones(bed, pixel, silt)
    const spar = stoneGrain(p, pixel, 0.018, 57)
    const shellColor = mix(color(0xB2_A5_8D), color(0xED_E3_C8), tint).mul(grit.mul(0.14).add(spar.mul(0.29)).add(1))
    this.colorNode = mix(host, shellColor, calcite)
    this.roughnessNode = float(0.25).add(silt.mul(0.11)).add(shell.mul(0.045)).add(grit.mul(0.03))
    this.normalNode = heightNormal(grit.mul(0.000054).sub(seams.mul(0.000077)).sub(wall.mul(0.00014)))
  }
}
