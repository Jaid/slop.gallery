import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {exp, float, floor, fract, hash, mix, mod, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, coasted, turn} from './lib/ringNodes.ts'

/** how many fireflies fly round the ring in each of its layers, and how many layers there are */
const columns = 32
const layers = 3

/** A swarm of fireflies bursts out of the rim in a flash, each flying out as far as its own and wandering on, blinking at a pace of its own, until the swarm has drifted apart and gone dark. */
export default class FirefliesRing extends PortalRing {
  readonly description = 'A swarm of fireflies bursts out of the rim in a flash, each flying out as fast and as far as its own and wandering on, blinking on and off at a pace of its own in the rim’s color or the swirl’s, until the swarm has drifted apart and gone dark.'
  readonly id = 'fireflies'
  readonly lifetime = 1.3
  /** an average firefly’s, each flying out as fast and as far as its own */
  override readonly pace = 0.7
  override readonly reach = 0.95
  readonly title = 'Fireflies'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, they go dark one by one, each at a moment of its own.
    const ending = this.ending(inputs)
    const round = fract(angle.div(turn)).mul(columns)
    // Each firefly keeps to its column round the ring, wandering no further than a quarter of it into its neighbors’, so only its own and the nearer neighbor’s can shine here.
    const nearer = step(0.5, fract(round)).mul(2).sub(1)
    let light: Node<'vec3'> = vec3(0)
    for (const side of [0, 1]) {
      const column = floor(round).add(nearer.mul(side))
      const id = mod(column.add(columns), columns)
      for (let layer = 0; layer < layers; layer++) {
        // One roll of its own, which every trait of it spreads differently.
        const seed = hash(id.add(layer * columns))
        const roll = (salt: number) => fract(seed.mul(salt * 97.31).add(salt * 0.618))
        // It flies out as fast and as far as its own and wanders on.
        const out = coasted(age, speed.mul(roll(1).mul(0.5).add(0.45)), roll(2).mul(0.9).add(0.3 + layer * 0.2)).add(1)
        const wander = sin(clock.mul(roll(3).mul(2).add(1.5)).add(roll(4).mul(turn))).mul(age.mul(0.15).add(0.05))
        const place = column.add(roll(5).mul(0.6).add(0.2)).add(wander)
        const sway = sin(clock.mul(roll(6).mul(2.4).add(1.2)).add(roll(7).mul(turn))).mul(0.03)
        const along = round.sub(place).mul(rho.mul(turn / columns))
        const distance = vec2(along, rho.sub(out).sub(sway)).length()
        // It blinks on and off at a pace of its own, but all of them shine in the flash they burst out in.
        const phase = fract(clock.mul(roll(8).mul(0.9).add(0.8)).add(roll(9)))
        const blink = smoothstep(0, 0.06, phase).mul(smoothstep(0.6, 0.45, phase)).max(exp(age.mul(-5)))
        const color = mix(mix(rim, vec3(1, 0.95, 0.65), 0.35), swirl, step(0.6, roll(10)))
        const dark = smoothstep(roll(11).mul(0.75), roll(11).mul(0.75).add(0.15), ending)
        light = light.add(color.mul(bell(distance, 0.02).mul(4.5).add(bell(distance, 0.065).mul(0.8))).mul(blink).mul(float(1).sub(dark)))
      }
    }
    return light.mul(smoothstep(0, 0.03, age)).mul(this.left(inputs, 0.75)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
