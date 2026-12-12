import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {exp, float, fract, min, mix, smoothstep, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, coasted, turn} from './lib/ringNodes.ts'

/** where each comet sets off round the rim, in radians, and how fast it races round at first, in radians per second */
const comets = [[0.3, 9.5], [1.62, 8.4], [2.83, 10.2], [4.05, 8.9], [5.31, 9.8]] as const
/** how fast the comets slow down, per second */
const braking = 1.4
/** radians of a comet’s way its tail spans, which fades over them */
const tailLength = 1.6

/** Comets race round the portal as the ring opens out, each trailing a long tail along the way it came, which spirals back in toward the rim, so together they draw the ring, until they slow and burn up. */
export default class CometsRing extends PortalRing {
  readonly description = 'Five comets race round the portal as the ring opens out, each with a white-hot head and a long tail cooling from the rim’s color to the swirl’s along the way it came, spiraling back in toward the rim, so together they draw the ring, until they slow and burn up.'
  readonly id = 'comets'
  readonly lifetime = 1.15
  /** the middle comet’s, whose head the others’ lead and trail */
  override readonly pace = 0.95
  override readonly reach = 1.09
  readonly title = 'Comets'

  glow(inputs: RingInputs) {
    const {age, angle, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, they burn up: their heads flare and dwindle and their tails shorten behind them.
    const ending = this.ending(inputs)
    const shortening = float(1).sub(ending.mul(0.85))
    let light: Node<'vec3'> = vec3(0)
    for (const [index, [start, pace]] of comets.entries()) {
      const radiusAt = (since: Node<'float'>) => coasted(since, speed.mul(0.85 + index * 0.05), 0.95 + index * 0.07).add(1)
      /** how far it has come round, in radians */
      const swept = float(1).sub(exp(age.mul(-braking))).mul(pace / braking)
      // how far round behind its head, in radians, along the way it came
      const behind = fract(swept.add(start).sub(angle).div(turn)).mul(turn)
      const came = step(behind, swept)
      // The tail lies where the head was: nearer the rim, as long ago as the head took to come round so far at its present pace.
      const now = exp(age.mul(-braking)).mul(pace)
      const path = radiusAt(age.sub(behind.div(now)).max(0))
      const fading = exp(behind.div(shortening.mul(-tailLength / 2.5))).mul(came)
      const across = rho.sub(path)
      const tail = bell(across, behind.mul(0.02).add(0.014)).add(bell(across, 0.05).mul(0.3)).mul(fading)
      const near = min(behind, float(turn).sub(behind)).mul(rho)
      const head = bell(vec2(near, rho.sub(radiusAt(age))).length(), float(1).sub(ending.mul(0.7)).mul(0.04)).mul(ending.add(1))
      light = light.add(mix(rim, swirl, smoothstep(0, tailLength, behind)).mul(tail.mul(4))).add(vec3(1, 0.97, 0.88).mul(head.mul(6)))
    }
    return light.mul(this.left(inputs, 0.7)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
