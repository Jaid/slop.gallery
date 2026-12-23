import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_worley_noise_float, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {ornamentMember} from '../frameGeometry.ts'
import {footprintOf} from './carving.ts'
import {frameSurface} from './frameAttributes.ts'
import frameStudio from './frameStudio.ts'

/**
 * Antler for pieces made by `antler`: brown and gray where the bark of a tree has stained it, pearled over the burr, furrowed down the beam and rubbed to ivory at every tip. Even kinds are beams, odd ones tines.
 */
export default class AntlerMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.6,
      clearcoat: 0.22,
      clearcoatRoughness: 0.35,
    })
    const surface = frameSurface()
    const {across: round, along: t, member, position: p} = surface
    const pixel = footprintOf(surface)
    const isTine = member.sub(ornamentMember).round().mod(2).greaterThan(0.5)
    const turn = round.mul(Math.PI * 2)
    const furrow = mx_noise_float(vec3(turn.cos().mul(2.6), turn.sin().mul(2.6), t.mul(6))).toVar('antlerFurrow')
    const groove = furrow.abs().smoothstep(0.2, 0.02).mul(visibleDetail(pixel, 0.004))
    const pearls = mx_worley_noise_float(p.mul(390)).smoothstep(0.55, 0.12).mul(visibleDetail(pixel, 0.0022))
    const rough = isTine.select(t.smoothstep(0.3, 0).mul(0.5), t.smoothstep(0.55, 0.04))
    const worn = isTine.select(t.smoothstep(0.42, 0.9), t.smoothstep(0.8, 0.99)).max(pearls.mul(rough).mul(0.35))
    const cloud = mx_noise_float(p.mul(21)).mul(0.5).add(0.5)
    const stained = mix(color(hsl.integer(60, 38, 37)), color(hsl.integer(77, 27, 70)), cloud.mul(0.65).add(furrow.mul(0.4)).add(0.15).clamp())
    const deep = mix(stained, color(hsl.integer(48, 38, 16)), groove.mul(rough.mul(0.5).add(0.4)))
    this.colorNode = mix(deep, color(hsl.integer(87, 24, 90)), worn)
    this.roughnessNode = mix(float(0.62), float(0.3), worn)
    this.normalNode = heightNormal(pearls.mul(rough).mul(0.0011).sub(groove.mul(0.0007)).add(cloud.mul(0.0004)))
  }
}
