import type {Field} from './base/Halo.ts'

import {floor, fract, hash, mix, mx_noise_float, sin, smoothstep, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, thread} from './lib/ringNodes.ts'

export default class SupernovaRing extends Halo {
  readonly description = 'A shock front of incandescent gas breaks into turbulent filaments of blue and raspberry. Stars flare through the thinning clouds.'
  readonly id = 'supernova'
  readonly title = 'Supernova'

  protected draw({angle, p, r, t, swirl}: Field) {
    // Advect the dust more slowly than the shock. Fold the low frequencies through the finer wisps.
    const drift = p.mul(t.mul(0.48).oneMinus())
    const cloud = mx_noise_float(vec3(drift.mul(4.6), t))
    const fold = mx_noise_float(vec3(drift.mul(10), cloud.mul(1.7).add(t)))
    const smoke = mx_noise_float(vec3(drift.mul(31).add(fold.mul(2)), t.mul(2)))
    const edge = r.sub(0.97).add(cloud.mul(0.14)).add(fold.mul(0.085)).add(smoke.mul(0.027))
    const fire = thread(edge, 0.013).mul(1.35).add(bell(edge, 0.085).mul(0.5))
    const vapor = bell(edge.add(0.06), 0.17).mul(smoke.mul(0.48).add(fold).add(0.49).max(0))
    const plume = mix(vec3(0.035, 0.24, 1.55), vec3(1.75, 0.025, 0.23), sin(angle.mul(3).add(cloud.mul(3)).sub(t.mul(2))).mul(0.5).add(0.5))
    const grid = p.mul(10)
    const seed = hash(floor(grid.x).add(32).add(floor(grid.y).add(32).mul(77)))
    const q = fract(grid).sub(0.5).add(vec2(fract(seed.mul(9)), fract(seed.mul(17))).sub(0.5).mul(0.4))
    const star = bell(q.length(), 0.084).mul(6).add(bell(q.x.mul(q.y), 0.005).mul(bell(q.length(), 0.18)).mul(2))
    const point = star.mul(smoothstep(0.49, 0.95, seed)).mul(bell(r.sub(1), 0.24)).mul(sin(seed.mul(70).add(t.mul(21))).mul(0.43).add(0.57))
    return plume.mul(vapor.add(fire)).add(swirl.mul(fire.mul(0.5))).add(vec3(point))
  }
}
