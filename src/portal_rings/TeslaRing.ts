import type {Field} from './base/PhasedRing.ts'
import type {V3} from './lib/patterns.ts'

import {cos, exp, float, floor, fract, hash, mix, sin, smoothstep, step, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, unit} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** how many times a second the arc strikes anew */
const strikes = 15

export default class TeslaRing extends PhasedRing {
  protected override readonly beyond = 0.75
  readonly description = 'Lightning with a memory. The arc strikes anew fifteen times a second, crooked down to its finest bend, throws branches that fork again, and every strike glows on in the air for a moment while the next is already somewhere else.'
  override readonly grains = [this.swarm(2600, mote => {
    const {age, clock, front, index, rim, roll, swirl, wane} = mote
    const strike = floor(clock.mul(strikes).add(roll(1)))
    const since = fract(clock.mul(strikes).add(roll(1)))
    const lucky = hash(strike.mul(131).add(float(index).mul(3)))
    const angle = hash(strike.mul(17).add(floor(roll(2).mul(9)).mul(91))).mul(turn).add(roll(3).sub(0.5).mul(0.08))
    const way = roll(4).mul(turn)
    const heading = vec3(cos(way), sin(way), roll(6).sub(0.5))
    return {
      at: around(angle, front.add(roll(5).sub(0.5).mul(0.1)), 0).add(heading.mul(since.mul(roll(7).mul(0.26).add(0.06)))),
      light: mix(mix(swirl, rim, 0.5), vec3(1), 0.4).mul(since.oneMinus().pow(2)).mul(step(0.45, lucky)).mul(4.5).mul(wane.oneMinus()).mul(step(0.02, age)),
      size: 0.0105,
      streak: heading.mul(-0.045),
    }
  })]
  readonly id = 'tesla'
  override readonly lifetime = 0.95
  readonly title = 'Tesla'

  protected override draw({across, angle, clock, out, rim, swirl, wane}: Field) {
    const tick = floor(clock.mul(strikes))
    const since = fract(clock.mul(strikes))
    const wide = out.mul(0.07).add(0.09)
    let light: V3 = vec3(0)
    for (const [back, glow] of [[0, 1], [1, 0.3], [2, 0.11]]) {
      const strike = tick.sub(back)
      const old = since.add(back)
      const bend = (scale: number, salt: number) => noise(around(angle, scale, strike.mul(3.71).add(salt)))
      const jag = bend(1.9, 0).mul(1.1).add(bend(5, 7).mul(0.62)).add(bend(13, 13).abs().sub(0.2).mul(0.42)).add(bend(34, 29).mul(0.17)).mul(wide).add(noise(around(angle, 6, clock.mul(9))).mul(0.008).mul(old))
      const bolt = across.sub(jag)
      const alive = smoothstep(wane.mul(1.5).sub(0.55), wane.mul(1.5).sub(0.2), unit(bend(2.4, 41).mul(1.5)))
      const fades = exp(old.mul(-1.1)).mul(glow)
      const core = bell(bolt, old.mul(0.004).add(0.0075))
      light = light.add(mix(rim, vec3(1), 0.7).mul(core.mul(7)).add(rim.mul(bell(bolt, 0.028).mul(1.5))).add(swirl.mul(bell(bolt, 0.1).mul(0.55))).mul(alive).mul(fades))
      if (back < 2) {
        for (const [salt, side] of [[3, 1], [5, -1], [8, 1]]) {
          // A branch leaves the arc, runs off to its side and ends.
          const runs = unit(bend(2.6, salt * 11).mul(1.7)).sub(0.56).max(0).mul(2.3)
          const limb = bolt.mul(side).sub(runs.mul(0.42)).sub(bend(17, salt * 5).mul(0.05)).sub(bend(39, salt * 3).mul(0.022))
          const thin = smoothstep(0.02, 0.3, runs).mul(smoothstep(1, 0.4, runs))
          light = light.add(mix(rim, vec3(1), 0.4).mul(bell(limb, 0.0062).mul(3.6)).add(swirl.mul(bell(limb, 0.035).mul(0.8))).mul(thin).mul(alive).mul(fades))
        }
      }
    }
    return light
  }
}
