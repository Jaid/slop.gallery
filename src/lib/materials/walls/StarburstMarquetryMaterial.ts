import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {wallPlane} from './wallPlane.ts'

/** Eight matched leaves of figured walnut open like a star in each panel. A mitered crossband and a maple string enclose the flush inlay. */
export default class StarburstMarquetryMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.38})
    const {p, pixel: footprint} = wallPlane()
    const pitch = 0.64
    const panel = p.div(pitch)
    const cut = mx_cell_noise_float(panel.floor()).mul(17)
    const xy = panel.fract().sub(0.5).abs().mul(pitch)
    // Bookmatch successive slices on the axes and diagonals, so even the pores mirror across the joints between leaves.
    const a = xy.x.max(xy.y)
    const b = xy.x.min(xy.y)
    const edge = float(pitch / 2).sub(a)
    const crossband = insideBy(edge.sub(0.029), footprint)
    const grain = mix(vec2(a.add(b.mul(0.35)), b.sub(a.mul(0.35))), vec2(b, a), crossband)
    const along = grain.x
    const across = grain.y
    // The cut grazes the growth rings at a shallow angle. Intermittent dark latewood and elongated vessels follow the same bend, not straight lines across the figure.
    const curl = mx_noise_float(vec2(along.mul(3.8).add(cut), across.mul(6.5)))
    const depth = across.add(curl.mul(0.024)).add(along.sub(0.21).pow2().mul(0.66))
    const phase = depth.mul(435).add(mx_noise_float(vec2(depth.mul(44), cut)).mul(1.8)).add(cut)
    const rings = phase.sin().mul(0.5).add(0.5).pow(5)
    const latewood = mix(float(0.246), rings, visibleDetail(footprint, 0.013))
    const figure = mx_noise_float(vec2(along.mul(2.3).add(cut), depth.mul(22)))
    const fiber = mx_noise_float(vec2(along.mul(12).add(cut), depth.mul(380))).mul(visibleDetail(footprint, 0.004))
    const vessels = fiber.smoothstep(0.18, 0.58)
    const tone = figure.mul(0.35).sub(latewood.mul(0.23)).add(fiber.mul(0.18)).add(0.53).clamp()
    const walnut = mix(color(hsl.integer(44, 51, 29)), color(hsl.integer(66, 58, 62)), tone).mul(crossband.mul(-0.32).sub(vessels.mul(0.23)).add(1))
    const fillet = insideBy(edge.sub(0.029).abs().sub(0.0035), footprint)
    const string = insideBy(edge.sub(0.029).abs().sub(0.0016), footprint)
    const rim = mix(color(hsl.integer(47, 29, 20)), color(hsl.integer(79, 51, 76)), string)
    const joint = insideBy(edge.sub(0.0009), footprint)
    this.colorNode = mix(walnut, rim, fillet).mul(joint.mul(-0.6).add(1))
    this.roughnessNode = figure.mul(0.07).add(vessels.mul(0.16)).add(joint.mul(0.28)).add(0.43)
    this.normalNode = heightNormal(latewood.mul(0.00014).sub(vessels.mul(0.00022)).sub(joint.mul(0.00055)))
  }
}
