import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '../filters.ts'
import {unit, wallCoordinates} from './coordinates.ts'

/** width of one rounded flute, in meters */
export const walnutFlute = 0.075

/**
 * Oiled walnut, carved into upright convex flutes with narrow shadowed valleys. Individual flutes vary in tone,
 * while long wandering grain and open pores follow their length. The rounded relief is real shading rather
 * than stripes painted onto a flat wall, and is filtered to its average at a distance.
 */
export default class FlutedWalnutWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.55,
      envMapIntensity: 0.45,
    })
    const {u, v, footprint} = wallCoordinates()
    const fluteCoordinate = u.div(walnutFlute)
    const index = fluteCoordinate.floor()
    const local = fluteCoordinate.fract().sub(0.5)
    const random = mx_cell_noise_float(vec2(index, 9))
    const detail = visibleDetail(footprint, 0.03)
    // A cosine arch meets its neighbor at zero height, without discontinuity at the cell edge.
    const profile = local.mul(Math.PI).cos().max(0).pow(1.5)
    const relief = mix(float(0.56), profile, detail)
    const wandering = mx_noise_float(vec3(u.mul(4), v.mul(0.8), 4)).mul(3)
    const ringsPhase = u.mul(190).add(wandering)
    const fine = visibleDetail(footprint, 0.006)
    const rings = mix(float(0.5), ringsPhase.sin().mul(0.5).add(0.5), fine)
    const pores = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(260), v.mul(8), 8))), visibleDetail(footprint, 0.003))
    const figure = unit(mx_noise_float(vec3(u.mul(9), v.mul(1.1), 3)))
    const grain = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(90), v.mul(3.5), 12))), fine)
    const timber = mix(color(hsl.integer(43, 40, 11)), color(hsl.integer(52, 45, 28)), figure.mul(0.5).add(random.mul(0.3)).add(0.1))
    this.colorNode = timber.mul(rings.sub(0.5).mul(0.27).add(pores.sub(0.5).mul(0.12)).add(grain.sub(0.5).mul(0.32)).add(1)).mul(relief.mul(0.35).add(0.65))
    this.roughnessNode = float(0.55).add(pores.mul(0.12)).sub(rings.mul(0.04))
    this.normalNode = heightNormal(profile.mul(0.007).mul(detail).add(pores.sub(0.5).mul(0.00025)))
  }
}
