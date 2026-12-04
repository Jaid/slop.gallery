import type {Node} from 'three/webgpu'

import {color, float, mix, mx_noise_float, positionGeometry, transformNormalToView, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'
import ChatoyantLightingModel from './ChatoyantLightingModel.ts'

/** Pilbara tiger iron: folded beds of gunmetal hematite and red jasper, with threads of gold quartz that light up on the turn. */
export default class TigerIronStoneMaterial extends MeshStandardNodeMaterial {
  private readonly chatoyance: Node<'vec3'>
  private readonly fibers: Node<'vec3'>

  constructor() {
    super({roughness: 0.23})
    this.name = 'Tiger iron'
    const p = positionGeometry
    const pixel = stoneFootprint(p).toVar()
    const dip = vec3(0.58, 0.82, 0.31)
    const strike = vec3(3.9, 0.28, -3.2)
    const drape = vec3(-0.42, 0.9, 1.45)
    const bend = p.dot(drape).add(0.68).toVar()
    const turn = p.dot(strike).add(bend.sin().mul(0.94)).toVar()
    const wave = turn.sin().toVar()
    const crimp = wave.pow2().add(0.065).sqrt().toVar()
    const height = p.dot(dip).add(crimp.mul(0.23)).toVar()
    const phase = height.mul(4.3).add(mx_noise_float(p.mul(0.84).add(27)).mul(1.48)).add(mx_noise_float(p.mul(3.1)).mul(0.25)).toVar()
    const layer = phase.mul(Math.PI * 2).cos().toVar()
    const resolved = visibleDetail(phase.fwidth(), 1)
    // The quartz beds open into lenses and pinch out again. Some of the much darker beds carry jasper.
    const alongBeds = vec3(p.x.mul(1.95), height.mul(11), p.z.mul(2.6))
    const lens = unitNoise(alongBeds.add(13)).smoothstep(0.23, 0.78).mul(0.59)
    const gold = layer.smoothstep(float(0.95).sub(lens), float(1.08).sub(lens))
    const chert = unitNoise(alongBeds.mul(vec3(1.4, 0.59, 0.86)).add(22)).smoothstep(0.29, 0.72)
    const quartz = mix(float(0.21), gold, resolved).toVar()
    const jasper = mix(float(0.18), layer.negate().smoothstep(0.37, 0.68).mul(chert), resolved).toVar()
    const hematite = quartz.oneMinus().sub(jasper).toVar()
    const edge = line(layer.sub(0.26).add(mx_noise_float(p.mul(16).add(7)).mul(0.16)), 0.058).mul(resolved).mul(chert).toVar()
    const cloud = unitNoise(p.mul(4.6).add(23))
    const ironGrain = stoneGrain(p, pixel, 0.013, 8).toVar()
    const iron = mix(color(0x42_42_47), color(0x8B_8A_87), cloud).mul(edge.mul(0.72).add(ironGrain.mul(0.2)).add(1))
    const red = mix(color(0x60_2B_22), color(0x9A_4D_3A), cloud).mul(ironGrain.mul(0.17).add(1))
    // Fine silk runs through the quartz rather than being painted on the polished surface.
    const silkSpace = vec3(p.dot(vec3(0.82, -0.58, 0)), height.mul(0.1), p.dot(vec3(-0.18, -0.25, 1)))
    const silk = stoneGrain(silkSpace, pixel, 0.0059, 15).toVar()
    const growth = phase.mul(6).add(mx_noise_float(p.mul(11)).mul(0.52)).toVar()
    const thread = growth.mul(Math.PI * 2).cos().mul(visibleDetail(growth.fwidth(), 1))
    const honey = mix(color(0x75_46_22), color(0xD2_99_42), cloud).mul(silk.mul(0.24).add(thread.mul(0.16)).add(1))
    this.colorNode = iron.mul(hematite).add(red.mul(jasper)).add(honey.mul(quartz))
    this.metalnessNode = hematite.mul(0.68)
    this.roughnessNode = hematite.mul(ironGrain.mul(0.035).add(0.18)).add(jasper.mul(0.34)).add(quartz.mul(silk.mul(0.047).add(0.23)))
    this.normalNode = heightNormal(silk.mul(quartz).mul(0.000043).add(thread.mul(quartz).mul(0.000057)).sub(edge.mul(0.000071)).add(ironGrain.mul(0.000042)))
    // Gradient of the curved bedding field, so the fibers fan out around the fold instead of pointing in a constant direction.
    const curl = wave.mul(turn.cos()).div(crimp).mul(0.23)
    const fiber = dip.add(strike.add(drape.mul(bend.cos().mul(0.94))).mul(curl)).normalize()
    this.fibers = transformNormalToView(fiber)
    this.chatoyance = color(0xF6_AF_4A).rgb.mul(quartz).mul(silk.mul(0.36).add(thread.mul(0.17)).add(0.64))
  }

  override setupLightingModel() {
    return new ChatoyantLightingModel(this.fibers, this.chatoyance)
  }
}
