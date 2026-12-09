import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {cos, float, fract, mix, mx_noise_float, sin, smoothstep, vec3} from 'three/tsl'

import {jewels} from '#src/lib/gallery/fusion/OrbitTrail.ts'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, coasted, turn} from './lib/ringNodes.ts'

/** how wide the ribbon is that the strands coil within, in meters, about as wide as a trail’s */
const ribbon = 0.7
/** how many times the strands coil round the ring, and how many beads of light run along each */
const coils = 7
const beads = 4

/** The ring of silk bursts back out of the rim, braided like the whirl’s trails: three strands in their sapphire, coral and gold coil round it, thick and bright where they pass in front, beads of light running along them, until it slows to a halt and frays into fluttering filaments over a flickering ember. */
export default class BraidRing extends PortalRing {
  readonly description = 'The ring of silk bursts back out of the rim, braided like the whirl’s trails: three strands in sapphire, coral and gold coil round it, beads of light running along them, tight at first and opening as it slows, fraying into fluttering filaments over a flickering ember.'
  readonly id = 'braid'
  readonly lifetime = 1.15
  readonly title = 'Braid'

  glow(inputs: RingInputs) {
    const {age, angle, clock, radius, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, it frays at once, its strands springing apart and thinning into filaments as its ember goes out.
    const ending = this.ending(inputs)
    const frayed = smoothstep(0.08, 0.75, age).max(ending)
    // A little wavy, as a hand would lay it.
    const front = coasted(age, speed).add(1).add(sin(angle.mul(3).add(clock.mul(2.3))).mul(0.025))
    /** across the ribbon, from −0.5 to 0.5 */
    const fiber = rho.sub(front).mul(radius).div(ribbon)
    // The braid is tight as it bursts out and opens as it frays, looser in places than in others, and coils unevenly, as braided by hand.
    const spread = mix(0.12, 0.3, frayed).mul(mx_noise_float(vec3(circle(angle, 1.6), clock.mul(0.3))).mul(0.35).add(1)).add(ending.mul(0.3))
    const coil = angle.mul(coils).sub(clock.mul(6.5)).add(mx_noise_float(vec3(circle(angle, 1.2), 4.1)).mul(1.4))
    /** along the ring, from 0 to 1 round it */
    const along = angle.div(turn)
    const strands = jewels.map((jewel, index) => {
      const twist = coil.add(index * turn / 3)
      /** 1 toward the camera, 0 away from it */
      const near = cos(twist).mul(0.5).add(0.5)
      const apart = fiber.sub(sin(twist).mul(spread))
      const girth = near.mul(0.007).add(0.006).mul(float(1).sub(ending.mul(0.6)))
      const stray = frayed.mul(sin(angle.mul(41).sub(clock.mul(9)).add(index * 1.9)).mul(0.25).add(1)).mul(0.04)
      const filaments = bell(apart, girth).add(bell(apart.sub(stray), girth.mul(0.6)).add(bell(apart.add(stray.mul(0.8)), girth.mul(0.6))).mul(frayed).mul(0.55))
      const bead = bell(fract(along.mul(beads).add(clock.mul(1.5)).add(index / 3)).sub(0.5), 0.035)
      return {
        /** how much of what lies behind it it hides, 0–1 */
        cover: bell(apart, girth.mul(1.8)),
        light: vec3(...jewel).mul(filaments.add(bell(apart, 0.045).mul(0.2)).add(bell(apart, 0.03).mul(bead).mul(2.4))).add(vec3(1, 0.95, 0.85).mul(bell(apart, 0.016)).mul(bead).mul(1.6)).mul(near.pow2().mul(0.8).add(0.2)),
        near,
      }
    })
    let braid: Node<'vec3'> = vec3(0)
    for (const strand of strands) {
      let lit: Node<'float'> = float(1)
      for (const other of strands) {
        if (other !== strand) {
          lit = lit.mul(float(1).sub(other.cover.mul(smoothstep(0, 0.3, other.near.sub(strand.near))).mul(0.9)))
        }
      }
      braid = braid.add(strand.light.mul(lit))
    }
    // The ember under the strands: hot as it bursts out, fraying and flickering as it cools.
    const heat = float(1).sub(frayed)
    const flicker = mx_noise_float(vec3(circle(angle, 6), clock.mul(5))).mul(0.5).add(0.5)
    const fray = smoothstep(0.15, 0.85, flicker.add(heat.mul(0.7)))
    const core = bell(fiber, 0.048).mul(1.4).add(bell(fiber, 0.152).mul(0.45))
    const ember = mix(swirl, rim, heat).add(vec3(heat.pow(4).mul(0.8))).mul(core).mul(fray).mul(heat.mul(0.85).add(0.15)).mul(0.5)
    return braid.mul(3.6).add(ember).mul(this.left(inputs, 0.45)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
