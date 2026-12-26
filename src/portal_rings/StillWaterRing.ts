import type {Field} from './base/PhasedRing.ts'
import type {V2} from './lib/patterns.ts'

import {exp, sin, smoothstep, vec2, vec3, vec4} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, twinkle} from './lib/patterns.ts'
import {bell} from './lib/ringNodes.ts'

/** where the light comes from, high on the left */
const sun = [-0.55, 0.83] as const
/** How water bent this way shines, and how much of what lies under it is lost to the shade: `slope` tells how steeply it falls to the right and up. */
const water = (slope: V2, rim: Field['rim'], swirl: Field['swirl']) => {
  const toward = slope.dot(vec2(...sun)).negate()
  const steep = slope.length()
  return {
    dark: toward.negate().max(0).mul(0.75).add(steep.mul(0.16)).min(0.86),
    light: rim.mul(toward.max(0).pow(1.5).mul(0.9)).add(vec3(1).mul(bell(toward.sub(0.78), 0.12).mul(3.2))).add(swirl.mul(steep.mul(0.16))),
  }
}

export default class StillWaterRing extends PhasedRing {
  readonly description = 'A stone falls into still water. A train of waves runs out, long swells behind and ever finer ripples ahead, as water sorts them. Each crest is lit from the upper left and throws a shadow on the other side, and the sun breaks into glints on them.'
  override readonly grains = [this.swarm(320, mote => {
    const {clock, front, roll, share, wane} = mote
    const angle = roll(1).mul(1.7).add(2.16 - 0.85)
    const back = roll(2).pow(1.3).mul(0.75)
    const sparkle = twinkle(clock, share, roll(3).mul(14).add(9), 14)
    return {
      at: around(angle, front.sub(back), 0.01),
      light: vec3(3.2, 3.3, 3.1).mul(sparkle).mul(smoothstep(0.9, 0.3, wane.add(roll(4).mul(0.3)))),
      look: vec4(roll(5), 0, 0, 0),
      size: roll(6).pow(3).mul(0.05).add(0.02),
    }
  }, q => ({light: bell(q.x.mul(q.y), 0.02).mul(bell(q.length(), 0.34)).add(bell(q.length(), 0.1))}))]
  readonly id = 'still-water'
  readonly title = 'Still Water'

  protected override draw({across, angle, clock, p, rho, rim, swirl, wane}: Field) {
    const wobble = noise(around(angle, 2.4, clock.mul(0.8))).mul(0.03).add(noise(around(angle, 7, clock.mul(1.3))).mul(0.008))
    const back = across.negate().add(wobble)
    const inside = back.max(0)
    // Short waves run ahead, long ones follow.
    const phase = inside.add(0.02).pow(0.62).mul(31)
    const height = smoothstep(-0.03, 0.05, back).mul(exp(inside.mul(-1.7))).mul(wane.oneMinus().pow(1.1)).mul(1.5)
    const slope = p.div(rho.max(0.01)).mul(sin(phase).mul(height)).add(vec2(noise(vec3(p.mul(9), clock.mul(1.2))), noise(vec3(p.mul(9).add(20), clock.mul(1.2)))).mul(0.1).mul(height))
    const {dark, light} = water(slope, rim, swirl)
    const wet = smoothstep(0.99, 1.05, rho)
    return {
      cover: dark.mul(wet),
      light: light.mul(wet),
    }
  }
}
