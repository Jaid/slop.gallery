import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, mx_worley_noise_vec2, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {unit, wallCoordinates} from './coordinates.ts'

/** height of a compacted lift, in meters */
export const earthLift = 0.16

/**
 * Rammed earth: layers of ocher, rose clay and pale sand compacted into shallow lifts. Long, slightly wandering
 * strata and granular inclusions run through the wall; faint seams mark the top of each lift. Dry, porous
 * and matte, without a repeating bitmap or seams tied to the Studio’s dimensions.
 */
export default class RammedEarthWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.95,
      envMapIntensity: 0.1,
    })
    const {u, v, footprint} = wallCoordinates()
    const detail = visibleDetail(footprint, 0.012)
    const fine = visibleDetail(footprint, 0.004)
    const wave = mx_noise_float(vec3(u.mul(0.6), v.mul(0.6), 3)).mul(0.075)
    const course = v.add(wave).div(earthLift)
    const lift = course.floor()
    const local = course.fract()
    const liftTone = mx_cell_noise_float(vec2(lift, 4))
    const bedding = unit(mx_noise_float(vec3(u.mul(1.8), v.add(wave).mul(15), 7)))
    const strata = unit(mx_noise_float(vec3(u.mul(3.5), v.add(wave).mul(40), 9)))
    const aggregate = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(95), v.mul(95), 13))), fine)
    const seam = local.min(local.oneMinus()).smoothstep(0, 0.045).oneMinus().mul(detail)
    // A few pale and dark grains stand out from the compacted sand close up.
    const grains = mx_worley_noise_vec2(vec2(u, v).mul(90)).x
    const flecks = grains.smoothstep(0.08, 0.2).oneMinus().mul(fine)
    const grit = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(32), v.mul(32), 17))), detail)
    const gravelCell = vec2(u, v).mul(45)
    const gravelDistance = mx_worley_noise_vec2(gravelCell).x
    // Cluster grains in some strata with a continuous mask, not a cell hash that would cut them off at cell boundaries.
    const gravelPatches = unit(mx_noise_float(vec3(u.mul(2), v.mul(4), 22))).smoothstep(0.5, 0.65)
    const gravel = insideBy(gravelDistance.sub(0.16), footprint.mul(45)).mul(gravelPatches).mul(bedding.smoothstep(0.43, 0.6)).mul(visibleDetail(footprint, 0.009))
    const mixTone = bedding.mul(0.42).add(strata.mul(0.18)).add(liftTone.mul(0.3)).add(0.05)
    const earth = mix(color(hsl.integer(39, 47, 31)), color(hsl.integer(66, 45, 58)), mixTone)
    this.colorNode = mix(earth.mul(aggregate.sub(0.5).mul(0.25).add(strata.sub(0.5).mul(0.2)).add(grit.sub(0.5).mul(0.26)).add(flecks.mul(0.07)).add(1)), color(hsl.integer(77, 22, 67)), gravel.mul(0.18)).mul(seam.mul(-0.2).add(1))
    this.roughnessNode = float(0.91).add(aggregate.mul(0.08)).min(1)
    this.normalNode = heightNormal(strata.sub(0.5).mul(0.0008).mul(detail).add(aggregate.sub(0.5).mul(0.0002)).add(grit.sub(0.5).mul(0.00045)).add(flecks.mul(0.0003)).add(gravel.mul(0.00035)).sub(seam.mul(0.0005)))
  }
}
