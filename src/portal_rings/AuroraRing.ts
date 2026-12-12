import type {RingInputs} from './base/PortalRing.ts'

import {exp, float, mix, mx_noise_float, sin, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** Curtains of an aurora unfurl out of the rim: a sharp lower border folding round the portal, rays rising out of it and shimmering along, with a fainter curtain behind it. */
export default class AuroraRing extends PortalRing {
  readonly description = 'Curtains of an aurora unfurl out of the rim: a sharp, bright lower border in the rim’s color folds and ripples round the portal, rays rise out of it and fade into the swirl’s color, shimmering as they drift along, with a fainter curtain hanging behind it.'
  readonly id = 'aurora'
  readonly lifetime = 1.3
  /** for its lower border */
  override readonly pace = 0.75
  override readonly reach = 1.05
  readonly title = 'Aurora'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, its curtains sink into their border and its veil fades.
    const ending = this.ending(inputs)
    const front = this.travelled(inputs).add(1)
    // The lower border folds and ripples round the portal; whole turns of the angle close round the ring without a seam.
    const fold = mx_noise_float(vec3(circle(angle, 1.8), clock.mul(0.5).add(age.mul(0.8)))).mul(0.15).add(sin(angle.mul(7).sub(clock.mul(1.6))).mul(0.03))
    const above = rho.sub(front).sub(fold)
    // Rays rise out of it, drifting along the curtain and shimmering, taller as it unfurls.
    const rays = mx_noise_float(vec3(circle(angle.add(clock.mul(0.12)), 11), clock.mul(0.7))).mul(0.5).add(0.5)
    const shimmer = sin(angle.mul(11).sub(clock.mul(5.5)).add(rays.mul(4))).mul(0.3).add(0.7)
    const height = rays.mul(0.5).add(0.18).mul(smoothstep(0, 0.35, age).mul(0.6).add(0.4)).mul(float(1).sub(ending.mul(0.85)))
    const curtain = smoothstep(-0.03, 0.012, above).mul(exp(above.max(0).div(height).negate())).mul(rays.pow(3).mul(2.6).add(0.12)).mul(shimmer)
    const border = bell(above, 0.012).mul(0.8).add(bell(above.add(0.03), 0.04).mul(0.3))
    // A fainter curtain hangs further out behind it, folding its own way.
    const behind = rho.sub(front).sub(0.1).add(fold.mul(0.6)).sub(sin(angle.mul(4).add(clock.mul(0.9))).mul(0.03))
    const strands = sin(angle.mul(29).add(clock.mul(1.1))).mul(0.5).add(0.5).pow(2).mul(0.6).add(0.2)
    const veil = smoothstep(-0.04, 0.02, behind).mul(exp(behind.max(0).div(height.mul(1.6)).negate())).mul(strands).mul(0.4).mul(float(1).sub(ending))
    const color = mix(mix(rim, vec3(1), 0.2), swirl, smoothstep(0, 0.45, above.max(0)))
    const light = color.mul(curtain.mul(2.4)).add(mix(rim, vec3(1), 0.45).mul(border).mul(rays.mul(0.8).add(0.4))).add(swirl.mul(veil))
    return light.mul(smoothstep(0, 0.06, age)).mul(this.left(inputs, 0.6)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
