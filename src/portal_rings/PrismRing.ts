import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {float, fract, mix, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, coasted, turn} from './lib/ringNodes.ts'

/** the colors a rainbow runs through, from its inside out */
const spectrum = [[1, 0.1, 0.06], [1, 0.45, 0.04], [0.9, 0.85, 0.08], [0.2, 1, 0.25], [0.08, 0.75, 1], [0.12, 0.25, 1], [0.5, 0.1, 1]] as const

/** A thin rainbow ring, red inside and violet outside like a halo round the moon, with a fainter one trailing it the other way round and glints running round it, slowing to a halt as it fades. */
export default class PrismRing extends PortalRing {
  readonly description = 'A thin rainbow ring, red inside and violet outside like a halo round the moon, with a fainter one trailing it the other way round and five glints running round it.'
  readonly id = 'prism'
  readonly lifetime = 1
  readonly title = 'Prism'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, speed, strength} = inputs
    // The next shockwave taking over, it thins to a hairline and is gone.
    const ending = this.ending(inputs)
    const out = coasted(age, speed)
    const width = out.mul(0.01).add(0.016).mul(float(1).sub(ending.mul(0.75)))
    /** the spectrum round the front, red inside for `direction` 1 and outside for −1 */
    const rainbow = (front: Node<'float'>, direction: number) => {
      let light: Node<'vec3'> = vec3(0)
      for (const [index, color] of spectrum.entries()) {
        light = light.add(vec3(...color).mul(bell(rho.sub(front).sub(width.mul((index - 3) * 1.3 * direction)), width.mul(0.9))))
      }
      return light
    }
    const front = out.add(1)
    const glints = bell(fract(angle.div(turn).mul(5).add(clock.mul(0.35))).sub(0.5), 0.025)
    const sheen = mix(vec3(1), rim, 0.3).mul(bell(rho.sub(front), width.mul(0.4))).mul(glints.mul(2.5).add(0.3))
    return rainbow(front, 1).mul(1.6).add(rainbow(out.mul(0.7).add(1), -1).mul(0.4)).add(sheen).mul(this.left(inputs, 0.35)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
