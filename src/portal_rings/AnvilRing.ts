import type {Field} from './base/PhasedRing.ts'
import type {F} from './lib/patterns.ts'

import {cos, exp, mix, sin, smoothstep, step, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, clustered, noise, ridge} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** sparks off the anvil and the splinters each bursts into */
const sparks = 460
const splinters = 16
const drag = 2.6

export default class AnvilRing extends PhasedRing {
  readonly description = 'A hammer on white-hot steel. Heavy sparks burst out of the whole rim into the room and toward you, sink in long arcs, and each one bursts again into a bush of splinters, as only steel does.'
  override readonly grains = [this.swarm(sparks * splinters, mote => {
    const {age, rim, roll, speed, swirl} = mote
    const {own, place} = clustered(mote.index, splinters)
    const isFirst = step(place, 0.5)
    const angle = own(1).mul(turn)
    const lean = own(2).mul(1.7).sub(0.45)
    const push = own(3).pow(1.2).mul(4.4).add(1.5).mul(speed.div(3.4))
    const heading = around(angle.add(own(4).sub(0.5).mul(0.7)), cos(lean), sin(lean))
    const flight = (time: F) => heading.mul(push.mul(exp(time.mul(-drag)).oneMinus()).div(drag)).add(around(angle, 1.01, 0)).sub(vec3(0, time.mul(time).mul(0.95), 0))
    const pace = (time: F) => heading.mul(push.mul(exp(time.mul(-drag)))).sub(vec3(0, time.mul(1.9), 0))
    const bursts = own(5).mul(0.42).add(0.24)
    const free = age.sub(bursts).max(0)
    const [round, up] = [roll(1).mul(turn), roll(2).mul(2).sub(1)]
    const flat = up.mul(up).oneMinus().sqrt()
    const away = vec3(cos(round).mul(flat), sin(round).mul(flat), up).mul(roll(3).mul(2.6).add(1))
    const lost = exp(free.mul(-8)).oneMinus().div(8)
    const lasts = roll(4).mul(0.26).add(0.16)
    const whole = step(age, bursts)
    const splinter = smoothstep(lasts, lasts.mul(0.3), free)
    const hot = vec3(4.6, 3.9, 2.9)
    return {
      at: mix(flight(bursts).add(away.mul(lost)).add(pace(bursts).mul(free).mul(0.4)).sub(vec3(0, free.mul(free).mul(1.2), 0)), flight(age), whole),
      light: mix(mix(swirl.mul(1.9), hot, exp(free.mul(-7))).mul(splinter), mix(rim.mul(2.6), hot, exp(age.mul(-4))).mul(isFirst), whole),
      size: mix(0.0105, 0.0165, whole),
      streak: mix(away.mul(exp(free.mul(-8))).mul(-0.05), pace(age).mul(-0.055), whole),
    }
  })]
  readonly id = 'anvil'
  override readonly lifetime = 1.2
  override readonly pace = 0.925
  override readonly reach = 1.125
  readonly title = 'Anvil'

  protected override draw({age, angle, rho, rim}: Field) {
    // The blow itself.
    const blow = exp(age.mul(-13))
    return mix(rim, vec3(1), 0.6).mul(bell(rho.sub(1), age.mul(0.7).add(0.05)).mul(blow).mul(ridge(noise(around(angle, 11, 2)), 2).add(0.5)).mul(3))
  }
}
