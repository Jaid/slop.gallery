import type {Field} from './base/PhasedRing.ts'
import type {F} from './lib/patterns.ts'

import {exp, mix, smoothstep, step, vec3} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'

import PhasedRing from './base/PhasedRing.ts'
import {around, eaten, fbm, noise, ridge, twinkle, unit} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** which pieces of the ring hold on the longest, the same for its glow and its grains */
const holding = (angle: F, across: F) => unit(fbm(around(angle, 3.4, across.mul(5).add(3))).mul(1.2)).mul(0.74).add(unit(noise(around(angle, 23, across.mul(21)))).mul(0.26))

export default class EmbersRing extends PhasedRing {
  readonly description = 'A ring of light burning away in fine threads. Its arcs thin out along a hairline of white fire, and right where that passes, thousands of embers break off, cool from white to the portal’s color and drift apart on the eddies of the hot air.'
  override readonly grains = [this.swarm(10_000, mote => {
    const {age, clock, life, rim, roll, share, swirl} = mote
    const angle = share.mul(turn)
    const across = roll(1).add(roll(2)).sub(1).mul(0.17)
    const breaks = holding(angle, across).add(0.075).div(1.1).mul(life).mul(0.62).add(0.08)
    const free = age.sub(breaks).max(0)
    const flown = exp(free.mul(-3.6)).oneMinus()
    const left = this.frontAt(breaks, mote)
    const reach = left.add(across).add(this.frontAt(age, mote).sub(left).mul(roll(3).mul(0.5).add(0.45))).add(flown.mul(roll(4).mul(0.3).add(0.04)))
    const heat = exp(free.mul(-6))
    const lasts = roll(6).pow(2).mul(0.5).add(0.22)
    const flicker = twinkle(clock, roll(8), roll(9).mul(30).add(24), 2).mul(1.1).add(0.45)
    return {
      at: carried(around(angle, reach, roll(5).sub(0.5).mul(flown).mul(0.5)), flown.mul(roll(3).mul(0.26).add(0.08)), clock.mul(0.9), 1.3),
      light: mix(mix(swirl.mul(1.7), rim.mul(1.8), heat), vec3(4.5), exp(free.mul(-22))).mul(flicker).mul(smoothstep(lasts, lasts.mul(0.15), free)).mul(step(breaks, age)),
      size: roll(7).pow(5).mul(0.016).add(0.0125),
      solid: smoothstep(lasts, lasts.mul(0.15), free).mul(step(breaks, age)).mul(0.6),
    }
  })]
  readonly id = 'embers'
  readonly title = 'Embers'

  protected override draw({across, age, angle, life, out, rim, swirl}: Field) {
    const band = out.mul(0.035).add(0.085)
    const {burning, left} = eaten(age.sub(0.08).div(life.mul(0.62)).max(0), holding(angle, across))
    const threads = ridge(noise(around(angle, 9, across.mul(26).sub(age.mul(3)))), 5).add(ridge(noise(around(angle.add(across.mul(0.8)), 21, across.mul(48))), 5).mul(0.6))
    const body = bell(across, band)
    return swirl.mul(body.mul(1.05)).add(rim.mul(body.mul(threads).mul(0.8))).mul(left).add(mix(rim, vec3(1), 0.4).mul(burning.mul(bell(across, band.mul(1.25))).mul(2.3)))
  }
}

