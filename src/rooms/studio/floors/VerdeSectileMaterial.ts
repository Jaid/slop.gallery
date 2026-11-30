import type {StudioFloorOptions} from '../finishes.ts'

import {color, float, mix, mx_cell_noise_float, mx_noise_float, mx_worley_noise_vec2, vec2} from 'three/tsl'

import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import StudioFloorMaterial, {floorCoordinates, jointBand} from './StudioFloorMaterial.ts'

const pitch = 0.74
const corner = 0.154

/** Octagonal ivory limestone with honey calcite fillets and Verde Alpi marble inserts. */
export default class VerdeSectileMaterial extends StudioFloorMaterial {
  constructor({center, reflections}: StudioFloorOptions) {
    const {point, footprint} = floorCoordinates(center)
    const grid = point.div(pitch).add(0.5).toVar()
    const local = grid.fract().sub(0.5).abs().mul(pitch).toVar()
    const toClip = float(pitch - corner).sub(local.x).sub(local.y).mul(Math.SQRT1_2).toVar()
    const toSide = float(pitch / 2).sub(local.x.max(local.y)).toVar()
    const inlay = insideBy(toClip, footprint).toVar()
    // Only the octagons meet along the original edges of the grid; each diamond spans four cells.
    const edge = toClip.min(toSide)
    const seam = toClip.abs().min(toSide.add(toClip.min(0).negate())).toVar()
    const joint = jointBand(seam, 0.00135, footprint).mul(visibleDetail(footprint, corner)).toVar()
    const fillet = jointBand(edge.sub(0.028).abs(), 0.007, footprint).mul(inlay.oneMinus()).toVar()
    const shell = mx_noise_float(point.mul(40)).mul(visibleDetail(footprint, 0.027)).toVar()
    const bed = mx_noise_float(vec2(point.x.mul(2.8), point.y.mul(10.5)).add(4)).mul(visibleDetail(footprint, 0.09)).toVar()
    const shellBeds = mx_noise_float(vec2(point.x.mul(4), point.y.mul(27)).add(bed.mul(0.55))).mul(visibleDetail(footprint, 0.05))
    const tone = mx_cell_noise_float(grid.floor()).mul(0.26).add(0.39)
    const limestone = mix(color(0xBE_AB_8B), color(0xED_E0_C9), tone.add(bed.mul(0.31)).add(shellBeds.mul(0.19)).add(shell.mul(0.09)))
    const calcite = mix(color(0x90_63_42), color(0xD5_AE_77), bed.mul(0.6).add(0.5))
    const mineral = mx_noise_float(point.mul(18).add(3)).toVar()
    // The green stone is brecciated: pale seams run around angular fragments of serpentine.
    const fracture = mx_worley_noise_vec2(vec2(point.x.mul(19).sub(point.y.mul(8)), point.x.mul(3).add(point.y.mul(11))).add(vec2(mineral.mul(0.43), shell.mul(0.19)))).toVar()
    const vein = fracture.y.sub(fracture.x).smoothstep(0.015, 0.11).oneMinus().mul(visibleDetail(footprint, 0.038))
    const green = mix(color(0x18_3D_32), color(0x5F_80_63), mineral.mul(0.48).add(fracture.x.mul(-0.35)).add(0.62))
    const marble = mix(green, color(0xAC_B6_9F), vein.mul(mineral.smoothstep(-0.68, 0.5)))
    const surface = mix(mix(limestone, calcite, fillet), marble, inlay)
    const edgeRoll = seam.smoothstep(0.0008, 0.0045).oneMinus().mul(visibleDetail(footprint, 0.012))
    super('verde-sectile', {
      albedo: mix(surface, color(0x78_6F_62), joint),
      height: shell.mul(0.000055).mul(inlay.oneMinus()).sub(edgeRoll.mul(0.0011)),
      roughness: mix(float(0.49).add(shell.mul(0.07)), float(reflections ? 0.23 : 0.32), inlay).add(joint.mul(0.24)),
      reflection: reflections ? {
        strength: 0.04,
        grazingStrength: 0.18,
        loss: mix(float(4.8), float(2.7), inlay),
        mask: joint.oneMinus().mul(inlay.mul(0.53).add(0.47)),
      } : undefined,
    })
  }
}
