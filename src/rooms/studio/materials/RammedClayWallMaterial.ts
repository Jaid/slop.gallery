import {color, mix, mx_noise_float, positionWorld, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {mineralFlecks, unit, wallPlane} from './wallFields.ts'

/** Rosy rammed earth. The strata run through the corners as if they were tamped in the same form, over a dry face of fine sand and pale stone. */
export default class RammedClayWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'rammed-clay',
      roughness: 0.92,
      envMapIntensity: 0.5,
    })
    const {point, pixel, seed} = wallPlane()
    const swell = mx_noise_float(positionWorld.mul(vec3(1.05, 1.65, 1.05))).toVar()
    const ripples = mx_noise_float(positionWorld.mul(vec3(4.3, 3.4, 4.3))).toVar()
    const y = positionWorld.y.add(swell.mul(0.065)).add(ripples.mul(0.011)).toVar()
    // The dense base of each lift, with less regular silt lenses and pinch-outs within it.
    const lift = y.div(0.37).add(0.11).fract().sub(0.5)
    const packed = lift.sub(0.045).abs().smoothstep(0.014, 0.24).oneMinus().toVar()
    const seam = lift.abs().mul(0.37).smoothstep(0.001, pixel.add(0.004)).oneMinus().mul(visibleDetail(pixel, 0.055))
    const bed = unit(mx_noise_float(vec3(positionWorld.x.mul(0.75), y.mul(10.3), positionWorld.z.mul(0.75)))).toVar()
    const lenses = unit(mx_noise_float(vec3(positionWorld.x.mul(2.2), y.mul(34), positionWorld.z.mul(2.2)))).smoothstep(0.31, 0.72).toVar()
    const sediment = mix(0.5, lenses, visibleDetail(pixel, 0.035))
    const bedding = mx_noise_float(vec3(positionWorld.x.mul(2.5), y.mul(93), positionWorld.z.mul(2.5))).mul(visibleDetail(pixel, 0.012)).toVar()
    const tone = bed.mul(0.62).add(sediment.mul(0.26)).add(unit(swell).mul(0.12)).toVar()
    const field = point.add(seed.mul(0.31)).toVar()
    const sand = mx_noise_float(field.mul(vec2(200, 260))).mul(visibleDetail(pixel, 0.007)).toVar()
    const grit = mineralFlecks(field.add(6.1), pixel, 106)
    const pits = sand.negate().smoothstep(0.08, 0.52).mul(packed.mul(0.35).add(0.65))
    const face = mix(color(0x9F_67_50), color(0xCF_AB_88), tone).mul(packed.mul(-0.16).add(sediment.mul(0.08)).add(bedding.mul(0.08)).sub(pits.mul(0.22)).add(0.96))
    this.colorNode = mix(face, color(0xE6_CF_AB), grit.cover.mul(0.56)).mul(seam.mul(-0.17).add(1))
    this.roughnessNode = pits.mul(0.06).add(packed.mul(0.035)).add(0.89)
    this.normalNode = heightNormal(ripples.mul(0.0008).add(sediment.mul(0.0013)).sub(seam.mul(0.0012)).add(bedding.mul(0.0006)).sub(pits.mul(0.001)).add(grit.relief.mul(0.0013)))
  }
}
