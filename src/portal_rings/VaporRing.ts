import type {RingInputs} from './base/PortalRing.ts'

import {mix, mx_fractal_noise_float, mx_noise_float, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, coasted} from './lib/ringNodes.ts'

/** A smoke ring of glowing vapor rolls out of the rim, billowing and curling as it slows, hot inside and cool outside, thinning into wisps that drift apart. */
export default class VaporRing extends PortalRing {
  readonly description = 'A smoke ring of glowing vapor rolls out of the rim, billowing and curling over itself as it slows and widens, hot in the rim’s color inside and cooling to the swirl’s outside, thinning into wisps that drift apart.'
  readonly id = 'vapor'
  readonly lifetime = 1.25
  readonly title = 'Vapor'

  glow({age, angle, clock, rho, rim, speed, strength, swirl}: RingInputs) {
    const out = coasted(age, speed.mul(0.7), 1)
    const width = out.mul(0.2).add(0.08)
    /** across its body, −1 inside to 1 outside */
    const across = rho.sub(out).sub(1).div(width)
    // It rolls over itself as it runs out, like a smoke ring, its billows curling along.
    const curl = mx_noise_float(vec3(circle(angle, 2.4), across.mul(0.6).add(clock.mul(0.4)))).mul(0.8)
    const billows = mx_fractal_noise_float(vec3(circle(angle, 5.5).add(curl), across.mul(1.1).sub(age.mul(2.4)).add(curl.mul(0.6))), 3).mul(0.5).add(0.5)
    const thinning = smoothstep(0.05, 1.1, age)
    const density = smoothstep(mix(0.12, 0.42, thinning), mix(0.75, 0.9, thinning), billows.mul(bell(across, 0.85)).mul(1.3))
    // a soft haze of the ring’s own under the billows, which they thin out of
    const haze = bell(across, 0.6).mul(thinning.oneMinus().mul(0.35))
    const heat = bell(across.add(0.35), 0.6).mul(thinning.oneMinus().mul(0.7).add(0.3))
    const vapor = mix(swirl, rim, heat).mul(density.mul(1.15).add(haze)).add(mix(rim, vec3(1), 0.4).mul(density.pow(3).mul(heat).mul(1.6)))
    return vapor.mul(this.left(age, 0.55)).mul(strength.div(2))
  }
}
