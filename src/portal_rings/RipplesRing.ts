import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {mix, mx_noise_float, sin, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, coasted, settling} from './lib/ringNodes.ts'

/** how many rings run out one after another */
const echoes = 4

/** Like a stone dropped into still water: thin rings run out one after another, each fainter, slower and nearer than the one before, their crests wobbling a little and glinting where the light catches them. Its first ring is its body, as far and as fast as any ring’s by itself. */
export default class RipplesRing extends PortalRing {
  readonly description = 'Like a stone dropped into still water: four thin rings run out one after another, each fainter, slower and nearer than the one before and cooling from the rim’s color to the swirl’s, their crests wobbling a little and glinting where the light catches them.'
  readonly id = 'ripples'
  readonly lifetime = 1.1
  readonly title = 'Ripples'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, its crests flatten out and smooth away, like water settling.
    const ending = this.ending(inputs)
    const flattening = ending.mul(3).add(1)
    // One wobble for every ring, which the later ones carry further.
    const wobble = mx_noise_float(vec3(circle(angle, 2.2), clock.mul(0.9))).mul(0.016)
    let light: Node<'vec3'> = vec3(0)
    for (let index = 0; index < echoes; index++) {
      const delay = index * 0.08
      const front = coasted(age.sub(delay).max(0), speed.mul(1 - index * 0.13), settling * (1 - index * 0.15)).add(1)
      const across = rho.sub(front).sub(wobble.mul(index * 0.6 + 1))
      const width = flattening.mul(0.015 + index * 0.005)
      // A bright crest, with a fainter swell of light just inside it.
      const crest = bell(across, width).mul(2.6).add(bell(across.add(width.mul(3.5)), width.mul(2.4)).mul(0.45)).add(bell(across, flattening.mul(0.06)).mul(0.22)).div(flattening)
      // Glints run round each crest, every other one the other way round; whole turns of the angle close round the ring without a seam.
      const glint = sin(angle.mul(index % 2 === 0 ? 11 : -7).add(clock.mul(1.7)).add(index * 1.9)).mul(0.5).add(0.5).pow(24)
      const started = smoothstep(delay, delay + 0.05, age)
      const color = mix(mix(rim, vec3(1), 0.3), swirl, index / (echoes - 1))
      light = light.add(color.mul(crest.mul(glint.mul(1.8).add(1))).mul(started).mul(1 - index * 0.2))
    }
    return light.mul(this.left(inputs, 0.45)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
