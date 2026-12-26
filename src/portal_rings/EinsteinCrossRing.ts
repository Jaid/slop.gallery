import type {Field} from './base/PhasedRing.ts'
import type {V3} from './lib/patterns.ts'

import {atan, cos, exp, float, log, mix, smoothstep, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {noise} from './lib/patterns.ts'
import {bell, circle} from './lib/ringNodes.ts'

export default class EinsteinCrossRing extends PhasedRing {
  readonly description = 'A quasar behind the lens, ten billion years old. Its one blinding point comes apart into four that slide round the circle, each flaring at a time of its own as stars of the lens cross in front, joined by hair-thin arcs of its galaxy, until two of them merge and are gone.'
  override readonly hush = 0
  readonly id = 'einstein-cross'
  override readonly lifetime = 1.3
  override readonly reach = 0.8
  readonly title = 'Einstein Cross'

  protected override draw({clock, front, p, q, r, rho, rim, swirl, t, wane}: Field) {
    const pass = t.sub(0.5).mul(0.5)
    const shear = 0.17
    const place = vec2(pass, pass.mul(0.42).add(0.02))
    // Its host galaxy through the sheared lens.
    const seen = q.mul(float(1).div(r.mul(r).max(0.05)).oneMinus()).add(q.mul(vec2(shear, -shear)))
    const off = seen.sub(place)
    const host = off.length()
    const lumps = noise(vec3(off.mul(26), 2)).mul(0.45).add(0.75)
    const threads_ = cos(atan(off.y, off.x).mul(2).add(log(host.add(0.02)).mul(6))).mul(0.5).add(0.5)
    const arcs = mix(rim.mul(1.3), mix(vec3(0.35, 0.6, 1.5), vec3(swirl), 0.5), smoothstep(0.02, 0.17, host)).mul(bell(host, 0.032).mul(1.25).add(bell(host, 0.115).mul(threads_.mul(0.62).add(0.14)))).mul(lumps)
    let light: V3 = arcs
    for (let image = 0; image < 4; image++) {
      const axis = image * Math.PI / 2
      const near = Math.cos(axis * 2)
      const lean = circle(float(axis), 1).dot(place)
      const slid = circle(float(axis + Math.PI / 2), 1).dot(place).mul(near * 2.6)
      const angle = slid.add(axis)
      const reach = lean.mul(0.5).add(near * 0.075).add(1)
      const middle = circle(angle, reach.mul(front))
      const away = p.sub(middle)
      const far = away.length()
      const flicker = noise(vec3(clock.mul(5), image * 9, 2)).mul(1.1).add(noise(vec3(clock.mul(19), image * 5, 7)).mul(0.35)).add(1).max(0.18)
      const born = smoothstep(0.02, 0.16, t).mul(smoothstep(0.98 - image * 0.05, 0.8 - image * 0.05, t))
      const spikes = bell(away.x, 0.0045).mul(exp(away.y.abs().mul(-9))).add(bell(away.y, 0.0045).mul(exp(away.x.abs().mul(-9)))).mul(1.7)
      const rings_ = cos(far.mul(170)).mul(0.5).add(0.5).mul(exp(far.mul(-26))).mul(0.6)
      light = light.add(mix(rim, vec3(1), 0.55).mul(bell(far, 0.0145).mul(5.5).add(bell(far, 0.05).mul(0.75)).add(spikes).add(rings_)).add(swirl.mul(exp(far.mul(-10)).mul(0.5))).mul(flicker).mul(born))
    }
    const left = wane.oneMinus().pow(0.9)
    const field = smoothstep(1.7, 1.2, r).mul(smoothstep(0.98, 1.04, rho))
    return {
      cover: field.mul(0.84).mul(left).mul(smoothstep(0, 0.1, t)),
      light: light.mul(field).mul(left),
    }
  }
}
