import type {FloorOrigin} from './layout.ts'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {floorPlane, stripe, tileAt} from './layout.ts'

const side = 0.26

/** Four hydraulic cement tiles make one compass rose. The colors are cast flush in a divided mold, not painted in relief. */
export default class WindroseFloorMaterial extends MeshStandardNodeMaterial {
  constructor(origin: FloorOrigin) {
    super({
      roughness: 0.76,
      envMapIntensity: 0.45,
    })
    this.name = 'Windrose cement tile'
    const {pixel, point} = floorPlane(origin)
    const {edge, id} = tileAt(point, side)
    const joint = stripe(edge, 0.0012, pixel)
    const ivory = color(hsl.integer(85, 24, 79))
    const petrol = color(hsl.integer(213, 57, 28))
    const ochre = color(hsl.integer(73, 64, 60))
    const oxide = color(hsl.integer(35, 65, 43))
    // The dividers register a fraction of a millimeter differently in each cast.
    const cast = mx_cell_noise_vec3(id)
    const bloom = mx_noise_float(point.mul(9).add(cast.xy.mul(16)))
    const sand = mx_noise_float(point.mul(124)).mul(visibleDetail(pixel, 1 / 124))
    const p = tileAt(point, side * 2).local.add(cast.xy.sub(0.5).mul(0.0016)).add(vec2(sand, bloom).mul(0.0008))
    const radius = p.length()
    const a = p.abs()
    const major = a.x.max(a.y)
    const minor = a.x.min(a.y)
    const diagonal = major.sub(minor).mul(Math.SQRT1_2)
    // Fold the rose along the eight bearings. Longer cardinal points cross the dial’s rim; each needle has a light and a dark vane.
    const cardinal = major.add(minor.mul(3.8)).sub(0.218).div(Math.hypot(1, 3.8))
    const ordinal = major.add(minor).mul(Math.SQRT1_2).add(diagonal.mul(3)).sub(0.143).div(Math.sqrt(10))
    const flank = minor.min(diagonal).mul(p.x.mul(p.y).mul(a.x.sub(a.y)).sign())
    const light = insideBy(flank, pixel)
    let print = mix(ivory, oxide, stripe(radius.sub(0.203), 0.003, pixel))
    print = mix(print, petrol, insideBy(radius.sub(0.187), pixel))
    print = mix(print, ochre, stripe(radius.sub(0.165), 0.0025, pixel))
    print = mix(print, mix(oxide, ochre, light), insideBy(ordinal, pixel))
    print = mix(print, mix(ochre, ivory, light), insideBy(cardinal, pixel))
    print = mix(print, oxide, insideBy(radius.sub(0.016), pixel))
    // A four-lobed knot in the space between dials, pieced together at their corners.
    const corner = vec2(side).sub(a)
    const lobes = vec2(corner.x.max(corner.y).sub(0.037), corner.x.min(corner.y)).length()
    print = mix(print, petrol, insideBy(lobes.sub(0.042), pixel))
    print = mix(print, oxide, insideBy(corner.length().sub(0.018), pixel))
    // Slurry that dried cloudy and small pores opened by honing, without raising the inlay above the tile.
    const pore = sand.smoothstep(0.46, 0.76)
    const chalk = bloom.smoothstep(0.06, 0.7).mul(0.045).add(edge.smoothstep(0.0015, 0.006).oneMinus().mul(cast.z).mul(0.05))
    const cement = mix(print, ivory, chalk).mul(bloom.mul(0.12).add(cast.z.mul(0.12)).add(sand.mul(0.09)).add(pore.mul(-0.22)).add(0.94))
    this.colorNode = mix(cement, color(hsl.integer(75, 12, 53)).mul(sand.mul(0.2).add(1)), joint)
    this.roughnessNode = mix(bloom.mul(0.06).add(0.74).add(pore.mul(0.09)), float(0.92), joint)
    this.normalNode = heightNormal(edge.smoothstep(0.0008, 0.003).mul(cast.z.mul(0.0004).add(0.0005)).mul(visibleDetail(pixel, 0.016)).sub(pore.mul(0.0003)))
  }
}
