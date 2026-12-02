import type {FloorOrigin} from './layout.ts'

import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, select, vec2, vec3} from 'three/tsl'

import {heightNormal, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {floorPlane, stripe} from './layout.ts'

const run = 0.46
const width = 0.092
const course = width * Math.SQRT2
const bevel = 0.0022

/** Smoked oak blocks, mitered into continuous chevrons, with alternating grain and a satin oil finish. */
export default class ChevronOakMaterial extends PlanarMirrorMaterial {
  constructor(center: FloorOrigin, reflections: boolean) {
    const {point, pixel: footprint} = floorPlane(center)
    const courseX = point.x.div(run)
    const strip = courseX.floor().toVar()
    const x = courseX.fract().mul(run).toVar()
    const rising = strip.mod(2).equal(0)
    const direction = select(rising, float(1), float(-1))
    // Unfold the zigzag into straight courses. Both halves meet on the same line at each miter.
    const courseAt = point.y.sub(select(rising, x, float(run).sub(x))).div(course)
    const row = courseAt.floor()
    const v = courseAt.fract().sub(0.5).mul(width).toVar()
    // Map each piece back into an orthogonal frame along and across its grain.
    const u = x.sub(run / 2).mul(Math.SQRT2).add(v.mul(direction)).toVar()
    const motif = mx_cell_noise_vec3(vec2(strip, row)).toVar()
    const seam = x.min(float(run).sub(x)).min(float(width / 2).sub(v.abs())).toVar()
    const joint = stripe(seam, 0.0008, footprint).mul(visibleDetail(footprint, width)).toVar()
    // The flanks of an off-center growth cone bend into cathedrals on the wider faces.
    const figure = mx_noise_float(vec3(u.mul(2.8), v.mul(12), motif.x.mul(91))).toVar()
    const meridian = u.add(motif.y.sub(0.5).mul(0.48)).toVar()
    const bent = v.add(meridian.mul(meridian).mul(motif.z.mul(0.39).add(0.065))).toVar()
    const knotU = u.sub(motif.y.sub(0.5).mul(0.42)).mul(0.57)
    const knotV = v.sub(motif.z.sub(0.5).mul(0.049))
    const knotDistance = vec2(knotU, knotV).length().toVar()
    const knot = motif.z.step(0.88)
    const knotWarp = knotDistance.smoothstep(0.006, 0.039).oneMinus().mul(knot)
    const phase = bent.mul(260).add(figure.mul(3.2)).add(motif.z.mul(9)).add(knotWarp.mul(7))
    const latewood = phase.sin().mul(0.5).add(0.5).pow(4).mul(visibleDetail(footprint, 0.024))
    const rays = mx_noise_float(vec3(u.mul(12), bent.mul(295), motif.y.mul(90))).mul(visibleDetail(footprint, 0.0075)).toVar()
    const heartwood = mix(color(0x68_42_30), color(0xB5_8A_5F), motif.x.mul(0.6).add(figure.mul(0.39)).add(0.25))
    const streaks = heartwood.mul(float(1).sub(latewood.mul(0.25)).add(rays.mul(0.19)))
    const eyelid = knotDistance.smoothstep(0.004, 0.011).oneMinus().mul(knot)
    const grain = mix(streaks, color(0x48_2C_21), eyelid.mul(0.77))
    const easedEdge = seam.smoothstep(0, bevel).oneMinus().mul(visibleDetail(footprint, bevel * 3))
    super(null, {
      color: 0xFF_FF_FF,
      envMapIntensity: reflections ? 1 : 0.25,
      roughness: 0.5,
      reflection: reflections ? {
        strength: 0.035,
        grazingStrength: 0.17,
        loss: 3.8,
        mask: joint.oneMinus(),
      } : undefined,
    })
    this.name = 'Smoked oak chevron'
    this.colorNode = mix(grain, color(0x34_25_1E), joint)
    this.normalNode = heightNormal(rays.mul(0.000052).sub(easedEdge.mul(0.00075)).sub(eyelid.mul(0.00016)))
    this.roughnessNode = float(0.44).add(joint.mul(0.29)).add(motif.z.sub(0.5).mul(0.12)).add(latewood.mul(0.055)).sub(rays.mul(0.04))
  }
}
