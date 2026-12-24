import type {Field} from './base/Halo.ts'

import {atan, cos, floor, fract, hash, log, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, thread} from './lib/ringNodes.ts'

export default class EinsteinRing extends Halo {
  readonly description = 'A galaxy slips behind the portal, whose gravity bends its light into two arcs. They stretch, meet and close into one blazing circle while the galaxies beyond smear past.'
  readonly id = 'einstein'
  readonly title = 'Einstein'

  protected draw({p, r, rim, swirl, t}: Field) {
    // The thin lens equation, the rim its Einstein radius, with the slight shear that splits the core into a cross of four.
    const pass = t.sub(0.44)
    const seen = p.mul(r.mul(r).max(0.05).reciprocal().oneMinus()).add(p.mul(vec2(0.07, -0.07)))
    const q = seen.sub(vec2(pass.mul(1.3), pass.mul(-0.62)))
    const disk = vec2(q.dot(vec2(0.83, 0.56)), q.dot(vec2(-0.56, 0.83)).mul(1.65))
    const d = disk.length()
    const arms = cos(atan(disk.y, disk.x).mul(2).add(log(d.add(0.02)).mul(5.2)).sub(t.mul(5))).mul(0.5).add(0.5).pow(2)
    const core = vec3(2.9, 1.9, 0.9).mul(bell(d, 0.034).mul(1.7).add(bell(d, 0.085).mul(0.75)))
    const gas = mix(swirl.mul(1.6), vec3(0.2, 0.55, 2.4), smoothstep(0.05, 0.3, d)).mul(bell(d, 0.25)).mul(arms.mul(1.5).add(0.16))
    // The rest of the sky, each galaxy bent into an arclet of its own.
    const sky = seen.mul(3.1).add(vec2(t.mul(-0.7).add(9.2), t.mul(0.33).add(7.7)))
    const cell = floor(sky)
    const seed = hash(cell.x.add(cell.y.mul(57)))
    const lean = seed.mul(40)
    const local = fract(sky).sub(0.5).sub(vec2(fract(seed.mul(13)), fract(seed.mul(29))).sub(0.5).mul(0.5))
    const oval = vec2(local.dot(vec2(cos(lean), sin(lean))), local.dot(vec2(sin(lean).negate(), cos(lean))).mul(2.4)).length()
    const far = mix(vec3(2.1, 0.75, 0.22), vec3(0.28, 0.75, 2.4), fract(seed.mul(7))).mul(bell(oval, 0.05).mul(1.6).add(bell(oval, 0.15).mul(0.42))).mul(step(0.32, seed))
    const aligned = bell(pass, 0.085)
    const circle = rim.mul(thread(r.sub(1), 0.01).mul(aligned.mul(2.1).add(0.09)))
    return core.add(gas).add(far).add(circle).mul(smoothstep(0.44, 0.62, r)).mul(smoothstep(1.62, 1.25, r))
  }
}
