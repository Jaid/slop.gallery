import type {RingInputs} from './base/PortalRing.ts'

import {float, floor, hash, mix, mx_fractal_noise_float, mx_noise_float, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, coasted} from './lib/ringNodes.ts'

/** how many times a second the arc jumps to a new shape */
const crackle = 24

/** A ring of crackling energy: a jagged arc that jumps to a new shape again and again, forking outward and flickering out in places, slowing as it runs out. */
export default class EnergyRing extends PortalRing {
  readonly description = 'A ring of crackling energy in the rim’s color: a jagged arc that jumps to a new shape 24 times a second, goes out in places and lashes forks out beyond it.'
  readonly id = 'energy'
  readonly lifetime = 0.75
  readonly title = 'Energy'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, it crackles out: ever more of the arc goes out until none is left, and it lashes out no more forks.
    const ending = this.ending(inputs)
    const out = coasted(age, speed)
    const front = out.add(1)
    const tick = floor(clock.mul(crackle))
    const jag = mx_fractal_noise_float(vec3(circle(angle, 6), tick.mul(1.73)), 3).mul(out.mul(0.05).add(0.1))
    const bolt = rho.sub(front).sub(jag)
    const live = smoothstep(ending.mul(1.3).sub(0.3), ending.mul(1.3).add(0.15), mx_noise_float(vec3(circle(angle, 2.2), tick.mul(2.9).add(5.1))))
    // Forks lash out beyond it in places.
    const fork = rho.sub(front).sub(0.05).sub(mx_fractal_noise_float(vec3(circle(angle, 7), tick.mul(1.31).add(11)), 3).abs().mul(0.3))
    const forking = smoothstep(0.1, 0.35, mx_noise_float(vec3(circle(angle, 3.1), tick.mul(0.7).add(23)))).mul(float(1).sub(ending))
    const hot = mix(rim, vec3(1), 0.6)
    const bolts = hot.mul(bell(bolt, 0.012).mul(6)).add(rim.mul(bell(bolt, 0.05)).mul(1.6)).add(swirl.mul(bell(bolt, 0.14)).mul(0.6)).mul(live)
    const forks = hot.mul(bell(fork, 0.009).mul(4)).add(rim.mul(bell(fork, 0.04)).mul(0.9)).mul(forking)
    const flicker = hash(tick).mul(0.35).add(0.65)
    return bolts.add(forks).mul(flicker).mul(this.left(inputs, 0.25)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
