import type {Node} from 'three/webgpu'

import {color, float, mix, mx_noise_float, positionGeometry, transformNormalToView, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain} from '../lib/sampling.ts'
import ChatoyantLightingModel from './ChatoyantLightingModel.ts'

/** Iron-stained fibrous quartz. The brown beds are fixed in the block; the gold silk sweeps across them with the light and eye. */
export default class TigersEyeStoneMaterial extends MeshStandardNodeMaterial {
  private readonly fiber: Node<'vec3'>
  private readonly silk: Node<'vec3'>

  constructor() {
    super({roughness: 0.24})
    this.name = 'Golden tiger’s-eye'
    const p = positionGeometry
    const footprint = stoneFootprint(p).toVar()
    const along = vec3(0.96, 0.12, -0.25).normalize()
    const across = vec3(0, 1, 0).sub(along.mul(along.y)).normalize()
    const depth = along.cross(across)
    const x = p.dot(along)
    const y = p.dot(across)
    const z = p.dot(depth)
    const bend = x.mul(4.5).add(z.mul(2.2)).add(y.mul(1.7)).toVar()
    const bed = y.sub(bend.sin().mul(0.033)).add(z.mul(0.26)).toVar()
    const phase = bed.mul(45).add(mx_noise_float(vec3(x.mul(2.1), bed.mul(9), z.mul(2.4))).mul(4.5)).toVar()
    const layers = mix(float(0.5), phase.sin().mul(0.5).add(0.5), visibleDetail(footprint, 0.11)).toVar()
    const stain = mx_noise_float(vec3(x.mul(1.2), bed.mul(7), z.mul(2)).add(11)).smoothstep(-0.52, 0.48)
    const quartz = layers.smoothstep(0.11, 0.88).mul(stain.mul(0.6).add(0.4)).toVar()
    const seams = layers.smoothstep(0.018, 0.17).oneMinus().mul(stain.smoothstep(0.1, 0.58))
    const hair = stoneGrain(vec3(x.mul(0.012), bed, z.mul(0.76)), footprint, 0.0025).toVar()
    const silkBands = stoneGrain(vec3(x.mul(0.035), bed, z.mul(0.28)).add(7), footprint, 0.011).toVar()
    const ground = mix(color(0x57_31_1F), color(0x85_50_2C), stain)
    const ocher = mix(ground, color(0xA7_75_3E), quartz)
    this.colorNode = mix(ocher, color(0x3B_25_1C), seams.mul(0.57)).mul(hair.mul(0.16).add(silkBands.mul(0.29)).add(1))
    this.roughnessNode = float(0.27).sub(quartz.mul(0.11)).add(hair.mul(0.035))
    this.normalNode = heightNormal(hair.mul(0.000035).add(silkBands.mul(0.00009)))
    // The fibers follow the bend and fan across each bed. This makes the specular ribbon travel across a bed instead of blinking on all at once.
    const tilt = bend.cos().mul(0.15).add(layers.sub(0.5).mul(0.59)).add(silkBands.mul(0.04))
    this.fiber = transformNormalToView(along.add(across.mul(tilt)).normalize()).toVar()
    this.silk = color(0xFF_BF_55).mul(quartz.mul(0.8).add(0.24)).mul(hair.mul(0.2).add(1)).toVar()
  }

  override setupLightingModel() {
    return new ChatoyantLightingModel(this.fiber, this.silk)
  }
}
