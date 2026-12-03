import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal} from '#src/lib/materials/filters.ts'
import getStudioEnvironment from '#src/lib/materials/getStudioEnvironment.ts'

import {periodicBand, pixelSpan, stoneGrain} from '../lib/solidDetail.ts'

/** Bull’s-eye malachite. A cut across successive copper-carbonate growth shells exposes nested eyes; between them the same shells meet in scallops. The bands lie *in* the polish, not in ridges on it. */
export default class MalachiteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: getStudioEnvironment(),
      envMapIntensity: 0.36,
      roughness: 0.16,
    })
    this.name = 'Bull’s-eye malachite'
    const p = positionGeometry
    const footprint = pixelSpan()
    const grain = stoneGrain(footprint, 380)
    const warp = mx_noise_vec3(p.mul(1.9).add(4)).mul(0.72)
    const lobes = mx_worley_noise_float(p.mul(vec3(2.6, 4.3, 3.2)).add(warp), 0.92)
    // One growth history for the whole mass: successive layers vary in thickness but line up where two lobes touch.
    // In some pockets growth spreads from a wall rather than a nodule. A single cut can cross long ribbons,
    // then tight eyes where round growth fronts overtake them.
    const wall = p.dot(vec3(0.66, 1.15, -0.34)).add(warp.x.mul(0.4)).fract().sub(0.5).abs().mul(2.6).add(warp.z.mul(0.55).add(0.24))
    const growth = lobes.min(wall).add(mx_noise_float(p.mul(3.4)).mul(0.12)).toVar()
    const course = growth.mul(4.7).add(growth.mul(10).sin().mul(0.26))
    const pixel = course.fwidth()
    const body = mix(color(hsl.integer(165, 69, 24)), color(hsl.integer(160, 76, 52)), mx_noise_float(p.mul(1.8).add(8)).smoothstep(-0.55, 0.55))
    const green = mix(body, color(hsl.integer(153, 57, 64)), periodicBand(course, 0.38, pixel.max(0.18)).mul(0.78))
    const dark = periodicBand(course.sub(0.28), 0.12, pixel.max(0.045))
    const layers = mix(green, color(hsl.integer(167, 61, 17)), dark.mul(0.86))
    // Hairline silk-green layers within the broader bands. Their width in screen space changes with the angle of the cut.
    const silk = periodicBand(growth.mul(28), 0.18)
    this.colorNode = layers.mul(silk.sub(0.18).mul(0.32).add(grain.mul(0.045)).add(1))
    this.roughnessNode = float(0.16).add(dark.mul(0.055)).sub(silk.mul(0.025))
    this.normalNode = heightNormal(grain.mul(0.000015))
  }
}
