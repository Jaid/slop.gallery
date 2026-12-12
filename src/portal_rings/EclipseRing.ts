import type {RingInputs} from './base/PortalRing.ts'

import {exp, float, mix, mx_fractal_noise_float, mx_noise_float, smoothstep, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** where round the ring the diamond flashes, in radians: high on the left */
const diamond = 2.3

/** A total eclipse: a thin brilliant ring runs a little way out of the rim, pearly streamers of corona feather out of it, longer in some directions than in others, and a dazzling diamond flashes on it with a short cross of spikes, dying away as the corona drifts out. */
export default class EclipseRing extends PortalRing {
  readonly description = 'A total eclipse: a thin brilliant ring runs a little way out of the rim, pearly streamers of corona feather out of it, longer in some directions than in others, and a dazzling diamond flashes on it with a short cross of spikes like a star’s caught in a lens, dying away as the corona drifts out and fades.'
  readonly id = 'eclipse'
  readonly lifetime = 1.25
  override readonly pace = 0.6
  override readonly reach = 0.4
  readonly title = 'Eclipse'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, its corona draws back into the ring and the ring thins away.
    const ending = this.ending(inputs)
    const base = this.travelled(inputs).add(1)
    const up = rho.sub(base)
    // Pearly streamers, long and feathery, reaching further out in some directions than in others, drifting out.
    const reach = mx_noise_float(vec3(circle(angle, 1.4), 7.1)).mul(0.5).add(0.5).mul(0.85).add(0.3).mul(smoothstep(0, 0.6, age).mul(0.65).add(0.35)).mul(float(1).sub(ending.mul(0.8)))
    // Three octaves of noise reach past ±1 now and then, so the fibers keep to 0 and up, or their power would be no number.
    const fibers = mx_fractal_noise_float(vec3(circle(angle, 10), up.mul(0.7).sub(age.mul(0.5)).add(clock.mul(0.05))), 3).mul(0.5).add(0.5)
    const streamers = exp(up.max(0).div(reach).negate()).mul(fibers.max(0).pow(1.6).mul(1.9).add(0.12)).mul(smoothstep(-0.02, 0.04, up))
    const ring = bell(up, float(1).sub(ending.mul(0.5)).mul(0.008)).mul(1.6).add(bell(up, float(1).sub(ending.mul(0.6)).mul(0.035)).mul(0.45))
    // The diamond flashes on the ring as it shows and dies away, with a short cross of spikes upright on the screen, like a star’s caught in a lens, which fades into its glare instead of reaching out of the ring like a needle.
    const offset = circle(angle, rho).sub(vec2(Math.cos(diamond), Math.sin(diamond)).mul(base))
    const from = offset.length()
    const spikes = bell(offset.x, 0.012).mul(bell(offset.y, 0.32)).add(bell(offset.y, 0.012).mul(bell(offset.x, 0.32))).mul(12)
    const flash = bell(from, 0.09).mul(40).add(bell(from, 0.3).mul(9)).add(bell(from, 0.7).mul(1.5)).add(spikes).mul(exp(age.mul(-1.5))).mul(smoothstep(0, 0.04, age)).mul(float(1).sub(ending))
    const corona = mix(swirl, vec3(1), 0.55).mul(streamers).add(mix(rim, vec3(1), 0.5).mul(ring)).add(vec3(1, 0.98, 0.93).mul(flash))
    return corona.mul(this.left(inputs, 0.75)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
