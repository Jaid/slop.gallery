import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {abs, float, floor, fract, hash, mix, smoothstep, step, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** where round the inner and the outer tube its electrodes break it, in radians */
const electrodes = [[0.6, 3.9], [2.2, 5.3]] as const
/** where round the outer tube a stretch of it never quite catches, and half how long it is, in radians */
const faulty = [4.4, 0.25] as const

/** Two tubes of neon run out of the rim and strike like a sign switching on: they stutter, catch and glow steady, broken where their electrodes are, one stretch of the outer tube never quite catching. */
export default class NeonRing extends PortalRing {
  readonly description = 'Two tubes of neon run out of the rim and strike like a sign switching on: they stutter, catch and glow steady, white-hot along their cores in a haze of the rim’s and the swirl’s colors, broken where their electrodes are, one stretch of the outer tube never quite catching.'
  readonly id = 'neon'
  readonly lifetime = 1.2
  /** for its inner tube */
  override readonly pace = 1.1
  override readonly reach = 0.4
  readonly title = 'Neon'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, it switches off like a sign: its tubes stutter out, the outer one first.
    const ending = this.ending(inputs)
    /** whether a tube is still lit as it switches off from `from` on in its handover, stuttering 36 times a second until it is out */
    const lit = (from: number, salt: number) => step(smoothstep(from, from + 0.5, ending), hash(floor(clock.mul(36)).add(salt)))
    const inner = this.travelled(inputs).add(1)
    const outer = inner.add(0.075)
    /** radians round the ring from `at` */
    const away = (at: number) => abs(fract(angle.sub(at).div(turn).add(0.5)).sub(0.5)).mul(turn)
    /** whether a tube is lit, striking `from` seconds on: it stutters 36 times a second until it has caught */
    const struck = (from: number, salt: number) => step(float(1).sub(smoothstep(from, from + 0.3, age)), hash(floor(age.mul(36)).add(salt)))
    /** a tube `radius` radii out in `color`, white-hot along its core, broken at its electrodes, which glow a little brighter beside the gaps */
    const tube = (radius: Node<'float'>, color: Node<'color'>, [first, second]: readonly [number, number]) => {
      const distance = rho.sub(radius)
      const light = mix(color, vec3(1), 0.85).mul(bell(distance, 0.004).mul(2.6)).add(color.mul(bell(distance, 0.02).mul(1.1).add(bell(distance, 0.08).mul(0.3))))
      const gap = (at: number) => {
        const arc = away(at).mul(radius)
        return smoothstep(0.012, 0.03, arc).mul(bell(arc.sub(0.034), 0.01).mul(0.6).add(1))
      }
      return light.mul(gap(first)).mul(gap(second))
    }
    // The faulty stretch keeps flickering long after the rest caught.
    const [faultyAt, faultyHalf] = faulty
    const flaky = mix(float(1), step(0.5, hash(floor(clock.mul(18)).add(9000))), smoothstep(faultyHalf, faultyHalf * 0.6, away(faultyAt)))
    const hum = hash(floor(clock.mul(30)).add(4000)).sub(0.5).mul(0.08).add(1)
    const light = tube(inner, rim, electrodes[0]).mul(struck(0.03, 1000)).mul(lit(0.2, 3000)).add(tube(outer, swirl, electrodes[1]).mul(struck(0.1, 2000)).mul(flaky).mul(lit(0, 4000)))
    return light.mul(hum).mul(this.left(inputs, 0.7)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
