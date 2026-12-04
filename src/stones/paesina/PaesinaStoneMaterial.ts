import type {Node} from 'three/webgpu'

import {color, float, mix, mx_cell_noise_float, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'

/** A family of steep fractures, with neighboring blocks shifted vertically by different amounts. */
function faults(phase: Node<'float'>, spacing: number, throwRange: number, pixel: Node<'float'>, seed: number) {
  const nearest = phase.round().toVar()
  const side = phase.sub(nearest).toVar()
  const slip = (block: Node<'float'>) => mx_cell_noise_float(vec3(block, seed, 7)).sub(0.5).mul(throwRange)
  // Use the unstepped coordinate to filter the offset at the break, not the derivatives of the block index.
  const distance = side.abs().mul(spacing)
  return {
    distance,
    offset: mix(slip(nearest.sub(1)), slip(nearest), side.div(pixel.div(spacing).clamp(0.0001, 0.6)).add(0.5).clamp()),
  }
}

/** Florentine ruin marble: faulted limestone with blue-gray cores and iron-stained beds that look like little ruined cities in section. */
export default class PaesinaStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.28})
    this.name = 'Pietra paesina'
    const p = positionGeometry
    const pixel = stoneFootprint(p).toVar()
    const broken = mx_noise_float(p.mul(1.35).add(14)).mul(0.48)
    const fault = faults(p.dot(vec3(0.95, 0.11, 0.32)).div(0.33).add(broken), 0.33, 0.27, pixel, 11)
    const splinter = faults(p.dot(vec3(0.79, 0.18, 0.567)).div(0.115).sub(broken).add(0.23), 0.115, 0.094, pixel, 47)
    const crack = fault.distance.min(splinter.distance).toVar()
    const bedding = p.dot(vec3(0.11, 1, 0.079)).add(fault.offset).add(splinter.offset).toVar()
    const lime = unitNoise(p.mul(4.1).add(12)).toVar()
    const layers = vec3(p.x.mul(0.64), bedding.mul(2.27), p.z.mul(0.77)).toVar()
    // Oxide fronts follow the strata. Their broad silica-gray cores are nearly bare, with fine umber
    // contours beside the strongest staining. Where fractures displaced the growth, the contours step.
    const front = mx_noise_float(layers.add(12)).add(mx_noise_float(layers.mul(2.6).add(8)).mul(0.21))
      .add(fault.distance.smoothstep(0.006, 0.11).oneMinus().mul(0.12)).toVar()
    const frontPixel = front.fwidth().mul(0.48).toVar()
    const oxidized = front.smoothstep(frontPixel.negate().sub(0.066), frontPixel.add(0.095)).toVar()
    const umber = line(front.sub(0.068), 0.033).max(line(front.sub(0.162), 0.018).mul(0.67)).max(line(front.sub(0.231), 0.013).mul(0.44)).toVar()
    const ash = mix(color(0x83_94_96), color(0xC2_C0_AE), lime.smoothstep(0.18, 0.78))
    const rust = mix(color(0xA7_62_38), color(0xDA_AF_72), front.smoothstep(0.081, 0.47))
    const paint = mix(mix(ash, rust, oxidized), color(0x62_3F_2E), umber.mul(0.86))
    // Much finer sedimentary laminae preserve the same offsets across the breaks.
    const silt = stoneGrain(vec3(p.x.mul(0.04), bedding, p.z.mul(0.053)), pixel, 0.017, 31).mul(0.17)
    const tooth = stoneGrain(p, pixel, 0.0046).toVar()
    const seam = insideBy(crack.sub(0.0008), pixel).mul(visibleDetail(pixel, 0.009)).toVar()
    const stained = unitNoise(p.mul(10).add(16)).smoothstep(0.28, 0.73)
    this.colorNode = mix(paint.mul(silt.add(tooth.mul(0.11)).add(1)), mix(color(0xCB_B9_9E), color(0x55_41_33), stained), seam.mul(0.8))
    this.roughnessNode = float(0.245).add(lime.mul(0.078)).add(seam.mul(0.075)).add(umber.mul(0.035))
    this.normalNode = heightNormal(tooth.mul(0.000042).add(silt.mul(0.00014)).sub(seam.mul(0.00016)))
  }
}
