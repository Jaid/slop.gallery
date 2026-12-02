import {color, mix, mx_cell_noise_vec3, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {bandBy, localWallPlane, unit} from './localWallPlane.ts'

/** Smoked quarter-sawn oak with broad, scooped flutes, small seams at the panel joints and pale medullary rays across the vertical grain. */
export default class FlutedOakWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'fluted-oak',
      roughness: 0.52,
      envMapIntensity: 0.65,
    })
    const {point, pixel, seed} = localWallPlane()
    const pitch = 0.065
    const panelWidth = 7 * pitch
    const panels = point.x.div(panelWidth).toVar()
    const random = mx_cell_noise_vec3(vec2(panels.floor(), seed.x.add(seed.y.mul(13)))).toVar()
    const inFlute = point.x.div(pitch).fract().sub(0.5).mul(pitch).toVar()
    const scoop = inFlute.div(0.03).pow2().oneMinus().max(0).pow2().mul(visibleDetail(pixel, pitch)).toVar()
    const jointDistance = panels.add(0.5).fract().sub(0.5).abs().mul(panelWidth)
    const joint = bandBy(jointDistance, 0.0015, pixel).toVar()
    const easedEdge = jointDistance.smoothstep(0.001, 0.004).oneMinus()
    const field = point.add(seed.mul(0.21)).add(random.xy.mul(1.4)).toVar()
    const figure = unit(mx_noise_float(field.mul(vec2(23, 1.6)))).toVar()
    const growth = field.x.mul(580).add(figure.mul(6)).toVar()
    const rings = mix(0.27, growth.sin().mul(0.5).add(0.5).pow(4), visibleDetail(pixel, 0.011))
    const pores = unit(mx_noise_float(field.mul(vec2(480, 38)))).smoothstep(0.5, 0.78).mul(visibleDetail(pixel, 0.003))
    const rays = unit(mx_noise_float(field.mul(vec2(69, 315)))).smoothstep(0.61, 0.86).mul(figure).mul(visibleDetail(pixel, 0.007))
    const tone = random.z.mul(0.53).add(figure.mul(0.47))
    const heartwood = mix(color(0x50_33_24), color(0xA4_77_4D), tone)
    const oak = mix(heartwood, color(0x6A_41_27), rings.mul(0.42)).mul(pores.mul(-0.24).add(1))
    this.colorNode = mix(oak, color(0xBB_92_67), rays.mul(0.34)).mul(scoop.pow2().mul(-0.23).add(1)).mul(joint.mul(-0.56).add(1))
    this.roughnessNode = scoop.mul(0.1).add(figure.mul(0.14)).add(pores.mul(0.08)).add(0.42)
    this.normalNode = heightNormal(scoop.mul(-0.009).sub(easedEdge.mul(0.0024).mul(visibleDetail(pixel, 0.01))).sub(pores.mul(0.00018)))
  }
}
