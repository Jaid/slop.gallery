import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, mix, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {getStudioEnvironment} from '#src/lib/materials/studioEnvironment.ts'

import {stoneFootprint} from '../lib/stoneDetail.ts'

/** Signed growth band, averaged to zero where a pixel spans half a cycle. */
const band = (phase: Node<'float'>) => phase.mul(2 * Math.PI).cos().mul(phase.fwidth().smoothstep(0.13, 0.5).oneMinus())

/** Bull’s-eye malachite. A section through a lobe shows nested eyes; a tangential cut through several fused lobes shows long scalloped ribbons instead. */
export default class MalachiteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: getStudioEnvironment(),
      envMapIntensity: 0.64,
      roughness: 0.18,
    })
    this.name = 'Banded malachite'
    const p = positionGeometry
    const q = p.mul(vec3(1.7, 2.1, 1.4)).add(mx_noise_vec3(p.mul(1.3)).mul(0.28))
    // Successive copper-rich growth fronts around neighboring nuclei meet along cusps. Their slow drift skews the eyes and opens some into sweeps.
    const lobes = mx_noise_float(q.mul(0.63).add(5)).smoothstep(-0.55, 0.45).mul(0.86).add(0.14)
    const shells = mx_worley_noise_float(q, 0.95).mul(lobes).add(q.dot(vec3(0.12, 0.54, -0.22)))
    const course = shells.mul(3.2).add(mx_noise_float(vec3(shells.mul(4), 2, 8)).mul(0.35))
    const broad = band(course).mul(0.5).add(0.5)
    const narrow = band(course.mul(3.2).add(broad.mul(0.3)))
    const filament = band(course.mul(11.6))
    const body = mix(color(hsl.integer(166, 73, 15)), color(hsl.integer(159, 78, 48)), broad)
    const silk = narrow.smoothstep(0.24, 0.94).mul(broad.mul(0.45).add(0.31))
    this.colorNode = mix(body, color(hsl.integer(154, 49, 74)), silk).mul(filament.mul(0.1).add(1))
    this.roughnessNode = broad.mul(0.06).add(0.16).add(silk.mul(0.025))
    const nap = mx_noise_float(p.mul(380)).mul(visibleDetail(stoneFootprint(), 0.0026))
    this.normalNode = heightNormal(filament.mul(0.000018).add(nap.mul(0.000025)))
  }
}
