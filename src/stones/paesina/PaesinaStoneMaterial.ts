import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, positionGeometry, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {periodicBand, pixelSpan, stoneGrain} from '../lib/solidDetail.ts'

/** Pietra paesina, the Florentine “landscape stone”. Offset beds of pale limestone, stained with iron oxides along the joints, read like ocher ramparts against a gray sky. */
export default class PaesinaStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.29})
    this.name = 'Pietra paesina'
    const p = positionGeometry
    const footprint = pixelSpan()
    const grain = stoneGrain(footprint, 320)
    // Two sets of steep fractures, with different strikes and spacing. Across most joints the horizon barely
    // shifts; here and there a whole slice slips, and the eye can follow the same bed across the break.
    const strike = vec2(p.dot(vec3(3.1, 0.53, 1.9)), p.dot(vec3(-0.8, 0.64, 1.2)))
    const joints = strike.add(strike.mul(vec2(1.7, 2.4)).add(3).sin().mul(0.36)).add(mx_noise_float(p.mul(1.3)).mul(0.09))
    const block = mx_cell_noise_vec3(joints.floor())
    const slip = block.x.sub(0.5).mul(block.y.pow2().mul(0.27).add(0.038))
    const edge = float(0.5).sub(joints.fract().sub(0.5).abs()).div(vec2(3.7, 1.6))
    const toJoint = edge.x.min(edge.y)
    const seep = toJoint.smoothstep(0, 0.061).oneMinus().pow2()
    const intact = visibleDetail(footprint, 0.24)
    // A front of ocher advances through a bed and a little farther up its joints. It leaves fine rings of
    // precipitated oxide on the warm side of the front; on the far side the limestone is still cool and pale.
    const level = p.dot(vec3(0.08, 1, -0.045)).add(mx_noise_float(p.mul(0.8)).mul(0.046)).add(slip).sub(seep.mul(block.z).mul(0.07))
    const course = level.mul(1.94).add(mx_noise_float(vec2(level.mul(1.25), 9)).mul(0.54))
    const h = course.fract()
    const pixel = course.fwidth()
    const load = mx_noise_float(p.mul(1.5).add(7)).smoothstep(-0.58, 0.46).mul(0.56).add(0.44)
    const stain = h.smoothstep(0.1, 0.52).mul(h.smoothstep(0.63, 0.65).oneMinus()).mul(load)
    const ripples = periodicBand(h.mul(16).add(h.mul(13).sin().mul(0.55)), 0.16, pixel.mul(16).max(0.12))
    const front = periodicBand(course.sub(0.641), 0.011, pixel.max(0.008))
    const mottle = mx_noise_float(p.mul(5.2)).add(stoneGrain(footprint, 74).mul(0.36)).smoothstep(-0.63, 0.65)
    const chalk = mix(color(hsl.integer(89, 29, 86)), color(hsl.integer(224, 10, 71)), mottle.mul(0.76))
    const amber = mix(color(hsl.integer(77, 51, 72)), color(hsl.integer(64, 53, 56)), h.smoothstep(0.29, 0.63))
    const iron = front.mul(load).mul(0.78).max(stain.mul(ripples).mul(0.42)).max(seep.mul(block.z).mul(0.4))
    const beds = mix(mix(chalk, amber, stain), color(hsl.integer(47, 53, 39)), iron)
    const joint = insideBy(toJoint.sub(0.0007), footprint).mul(visibleDetail(footprint, 0.006))
    const stone = mix(mix(chalk, color(hsl.integer(74, 41, 66)), 0.25), mix(beds, color(hsl.integer(82, 29, 82)), joint.mul(0.78)), intact)
    this.colorNode = stone.mul(grain.mul(0.074).add(1))
    this.roughnessNode = float(0.28).add(mottle.mul(0.05)).add(joint.mul(0.06))
    this.normalNode = heightNormal(grain.mul(0.000026).sub(joint.mul(0.000025)))
  }
}
