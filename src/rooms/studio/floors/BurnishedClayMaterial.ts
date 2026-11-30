import type {StudioFloorOptions} from '../finishes.ts'

import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, select, vec2} from 'three/tsl'

import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import StudioFloorMaterial, {floorCoordinates} from './StudioFloorMaterial.ts'

const gritPitch = 0.023

/** Seamless iron-rich earthen plaster, hand burnished with a float. The faint sheen follows the overlapping strokes. */
export default class BurnishedClayMaterial extends StudioFloorMaterial {
  constructor({center}: StudioFloorOptions) {
    const {point, footprint} = floorCoordinates(center)
    const cloud = mx_noise_float(point.mul(0.63).add(8)).toVar()
    const wash = mx_noise_float(point.mul(2.4).add(cloud.mul(0.43))).toVar()
    const silt = mx_noise_float(point.mul(200)).mul(visibleDetail(footprint, 0.008)).toVar()
    // Two scales of feathered trowel marks interrupt the broader patches of natural pigment.
    const smear = mx_noise_float(vec2(point.x.mul(2.2).sub(point.y.mul(1.4)), point.x.mul(5).add(point.y.mul(12)).add(wash.mul(2.6)))).toVar()
    const strokes = smear.smoothstep(-0.12, 0.48).mul(wash.smoothstep(-0.48, 0.37)).toVar()
    const pigment = cloud.mul(0.55).add(wash.mul(0.25)).sub(strokes.mul(0.15)).add(silt.mul(0.065)).add(0.52)
    const clay = mix(color(0x95_52_3C), color(0xC3_86_5D), pigment.clamp()).toVar()
    // Occasional little grains of pale quartz and chipped grog. Each fits inside its cell even at maximum jitter.
    const cell = point.div(gritPitch).toVar()
    const grain = mx_cell_noise_vec3(cell.floor()).toVar()
    const crumb = cell.fract().sub(0.5).sub(grain.xy.sub(0.5).mul(0.49)).mul(gritPitch).toVar()
    const length = vec2(crumb.x.mul(grain.z.mul(0.6).add(0.7)), crumb.y.add(crumb.x.mul(grain.x.sub(0.5)))).length().add(silt.mul(0.0008))
    const speck = insideBy(length.sub(grain.y.mul(0.0022).add(0.0007)), footprint).mul(grain.z.step(0.72)).mul(visibleDetail(footprint, 0.01)).toVar()
    const aggregate = select(grain.x.lessThan(0.62), color(0x6B_49_39), color(0xD8_B3_89))
    const pores = silt.smoothstep(-0.68, -0.32).oneMinus().toVar()
    super('burnished-clay', {
      albedo: mix(clay.mul(pores.mul(-0.19).add(1)), aggregate, speck.mul(0.45)),
      height: wash.mul(0.0012).add(smear.mul(0.00038)).add(silt.mul(0.00006)).sub(pores.mul(0.00013)).add(speck.mul(0.00012)),
      roughness: float(0.71).sub(strokes.mul(0.25)).add(pores.mul(0.09)).add(silt.mul(0.04)),
    })
  }
}
