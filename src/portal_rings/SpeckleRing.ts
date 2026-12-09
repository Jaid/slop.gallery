import type {RingInputs} from './base/PortalRing.ts'

import {mix, mx_fractal_noise_float, mx_noise_float, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, coasted} from './lib/ringNodes.ts'

/** A ring of light in the portal’s colors runs out and slows, burning away into broken arcs that glow white-hot at their edges and crumble into specks drifting on out. */
export default class SpeckleRing extends PortalRing {
  readonly description = 'A ring of light in the portal’s colors, which burns away from 0.1 s on into broken arcs, white-hot at their edges, crumbling into specks that flicker and drift on out.'
  readonly id = 'speckle'
  readonly lifetime = 1.25
  readonly title = 'Speckle'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, it burns away at once, a white-hot front sweeping through its arcs, and its specks are blown on out.
    const ending = this.ending(inputs)
    const out = coasted(age, speed)
    const across = rho.sub(out).sub(1)
    const band = out.mul(0.05).add(0.08)
    const burnt = smoothstep(0.1, 1, age).max(ending)
    const flame = mx_fractal_noise_float(vec3(circle(angle, 3.4), across.mul(5).add(age.mul(1.2))), 3).mul(0.5).add(0.5)
    const threshold = mix(0.2, 0.85, burnt).add(ending.mul(0.5))
    const alive = smoothstep(threshold, threshold.add(0.08), flame)
    const edge = bell(flame.sub(threshold), 0.035)
    const fire = mix(swirl, rim, 0.5).mul(alive).mul(1.6).add(mix(rim, vec3(1), 0.35).mul(edge).mul(3.5)).mul(bell(across, band))
    // Specks crumble off it and drift on out, flickering.
    const drifted = circle(angle, rho.sub(age.mul(0.25)).sub(ending.mul(0.2)).mul(11))
    const speck = mx_noise_float(vec3(drifted, clock.mul(0.7)))
    const flicker = mx_noise_float(vec3(drifted, clock.mul(9))).mul(0.4).add(0.8)
    const specks = smoothstep(0.3, 0.45, speck).mul(bell(across.sub(0.05), band.mul(3))).mul(burnt.mul(3).min(1)).mul(flicker)
    return fire.add(mix(rim, vec3(1, 0.85, 0.5), 0.3).mul(specks).mul(4)).mul(this.left(inputs, 0.7)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
