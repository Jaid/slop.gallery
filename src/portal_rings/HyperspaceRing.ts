import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {cos, float, floor, fract, hash, log, max, mix, mx_noise_float, sin, smoothstep, step, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, repeat, thread, turn} from './lib/ringNodes.ts'

/** how wide a star glows at least before it stretches, in meters, so the ring shows from the start around a disc as small as the singularity too, where a share of the disc is thinner than a pixel */
const pinpoint = 0.0015

export default class HyperspaceRing extends Halo {
  readonly description = 'Every star around the rim stretches into a needle of blue light. The tunnel lunges at you, tears open in a white ring and drops back to pinpoints.'
  readonly id = 'hyperspace'
  readonly title = 'Hyperspace'

  protected draw({angle, r, radius, rim, swirl, t}: Field) {
    const stretch = smoothstep(0.05, 0.52, t).pow(1.6).mul(smoothstep(0.98, 0.8, t))
    const rush = t.mul(0.55).add(smoothstep(0.1, 0.9, t).mul(0.95))
    const star = float(pinpoint).div(radius.max(0.01)).mul(smoothstep(0.32, 0.12, t))
    let light: Node<'vec3'> = vec3(0)
    for (const [layer, count] of [64, 97, 141, 190].entries()) {
      const cell = floor(fract(angle.div(turn)).mul(count).add(0.5)).mod(count)
      const seed = hash(cell.add(layer * 311 + 3))
      const other = fract(seed.mul(57.3))
      const across = repeat(angle, count).add(other.sub(0.5).mul(0.5 * turn / count)).mul(r)
      const near = fract(seed.mul(17.1).add(rush.mul(seed.mul(0.7).add(0.75))))
      // The nearer a star, the faster it slides outward: the tunnel in perspective.
      const head = near.mul(-0.72).add(1.05).reciprocal().mul(0.5)
      const tail = head.sub(stretch.mul(head).mul(0.62).add(max(0.014, star.mul(4))))
      const along = r.sub(tail).div(head.sub(tail))
      const streak = smoothstep(0, 1, along).pow(1.5).mul(smoothstep(1.05, 0.98, along))
      const width = max(head.mul(0.0034).add(0.0016), star)
      const glare = bell(across, width).add(bell(across, width.mul(3.6)).mul(0.2))
      const tint = mix(vec3(0.75, 0.08, 1.5), mix(vec3(0.1, 0.5, 2.5), swirl.mul(1.6), step(0.72, other)), along.saturate()).add(vec3(1.7, 1.9, 2.1).mul(along.saturate().pow(7)))
      light = light.add(tint.mul(streak.mul(glare)).mul(smoothstep(0, 0.14, near)).mul(seed.mul(1.5).add(0.6)))
    }
    const jump = bell(t.sub(0.77), 0.1)
    const front = thread(r.sub(smoothstep(0.62, 0.95, t).mul(0.72).add(0.66)), 0.014)
    const cloud = mx_noise_float(vec3(cos(angle).mul(2.6), sin(angle).mul(2.6), log(r.max(0.05)).mul(3.4).sub(rush.mul(8)))).mul(0.5).add(0.5).pow(2.4)
    const tunnel = mix(swirl, vec3(0.1, 0.35, 1.9), cloud).mul(cloud.mul(stretch).mul(1.15)).mul(bell(r.sub(0.98), 0.42))
    return light.mul(0.72).add(tunnel).add(rim.mul(front.mul(jump).mul(2.2))).mul(smoothstep(0.4, 0.52, r)).mul(smoothstep(1.68, 1.3, r))
  }
}
