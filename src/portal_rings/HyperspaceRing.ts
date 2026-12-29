import type {Field} from './base/PhasedRing.ts'

import {exp, float, fract, log, mix, smoothstep, step, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, ridge, twinkle} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

export default class HyperspaceRing extends PhasedRing {
  readonly description = 'The jump to hyperspace, with real depth. Nine thousand stars hang still for a heartbeat, then each is drawn out into a hair-thin needle that truly flies past you, blue where it is fast and white at its tip, through a tunnel gone dark. A white ring tears it open, and they drop back to points, elsewhere.'
  override readonly grains = [this.swarm(9000, mote => {
    const {age, clock, front, rim, roll, share, swirl, t} = mote
    const angle = share.mul(turn).add(roll(1).mul(0.01))
    const stretch = smoothstep(0.08, 0.5, t).pow(1.8).mul(smoothstep(0.93, 0.76, t))
    const rush = t.mul(0.16).add(smoothstep(0.12, 0.86, t).mul(roll(2).mul(0.7).add(0.9)))
    const z = fract(roll(3).add(rush))
    // The nearer a star, the faster it slides outward: the tunnel in perspective.
    const head = float(1).div(z.mul(-0.76).add(1.05)).mul(0.62).mul(front.mul(0.62).add(0.38)).add(0.36)
    const long = stretch.mul(head).mul(roll(4).mul(0.55).add(0.3))
    const bright = roll(5).pow(4)
    const shown = smoothstep(0, 0.16, z).mul(smoothstep(1, 0.86, z)).mul(smoothstep(0.98, 1.06, head.sub(long.mul(0.2))))
    const color = mix(mix(vec3(0.24, 0.62, 1.9), swirl.mul(1.5), roll(6).mul(0.7)), vec3(rim).mul(1.5), bright.mul(0.7).add(stretch.oneMinus().mul(0.3)))
    const last = smoothstep(roll(7).mul(0.09).add(0.91), roll(7).mul(0.09).add(0.86), t)
    return {
      at: around(angle, head, z.mul(0.3)),
      light: color.mul(bright.mul(2.2).add(0.34)).mul(shown).mul(last).mul(mix(twinkle(clock, roll(8), 15, 2).mul(0.7).add(0.5), float(1), stretch)).mul(smoothstep(0, 0.04, age)),
      size: bright.mul(0.007).add(0.0088).mul(z.mul(0.5).add(0.75)),
      solid: shown.mul(0.35).mul(last),
      streak: around(angle, long.negate(), 0),
    }
  })]
  override readonly hush = 0
  readonly id = 'hyperspace'
  override readonly lifetime = 1.3
  override readonly reach = 0.8
  readonly title = 'Hyperspace'

  protected override draw({angle, clock, front, rho, rim, swirl, t}: Field) {
    const stretch = smoothstep(0.08, 0.5, t).pow(1.8).mul(smoothstep(0.96, 0.78, t))
    const depth = log(rho.max(0.2))
    const veil = ridge(noise(around(angle, 7, depth.mul(1.2).sub(clock.mul(3.4)))), 3).mul(0.6).add(ridge(noise(around(angle, 23, depth.mul(1.6).sub(clock.mul(5)))), 3).mul(0.5))
    const tunnel = smoothstep(front.mul(1.75), front.mul(1.05), rho).mul(smoothstep(0.985, 1.05, rho))
    const burst = t.sub(0.74)
    const ring = burst.max(0).mul(5.4).add(1)
    const front_ = bell(rho.sub(ring), 0.012).mul(1.8).add(exp(rho.sub(ring).min(0).mul(9)).mul(step(rho, ring)).mul(0.4)).mul(step(0, burst)).mul(smoothstep(0.24, 0.02, burst))
    const split = vec3(bell(rho.sub(ring.add(0.022)), 0.016), 0, bell(rho.sub(ring.sub(0.026)), 0.018)).mul(step(0, burst)).mul(smoothstep(0.24, 0.02, burst))
    const lens = bell(rho.sub(1.02), 0.05).mul(stretch).mul(0.6)
    return {
      cover: tunnel.mul(stretch.mul(0.62).add(0.26)).mul(smoothstep(0, 0.06, t)).mul(smoothstep(1, 0.9, t)),
      light: mix(vec3(0.1, 0.36, 1.2), vec3(swirl), 0.5).mul(veil.mul(tunnel).mul(stretch).mul(0.62)).add(mix(rim, vec3(1), 0.5).mul(front_)).add(split.mul(0.8)).add(rim.mul(lens)),
    }
  }
}
