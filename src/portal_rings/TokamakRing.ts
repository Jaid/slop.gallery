import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {cos, float, mix, sin, smoothstep, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, shifted} from './lib/patterns.ts'
import {bell} from './lib/ringNodes.ts'

export default class TokamakRing extends PhasedRing {
  protected override readonly beyond = 0.7
  readonly description = 'Plasma held in a ring by nothing but magnets, as in the tokamak of a fusion reactor. Five ropes of it wind round each other, braided and pinched by their own field, violet where they are thin and white where they touch, until the confinement fails and they whip outward in loops.'
  readonly id = 'tokamak'
  override readonly lifetime = 1.05
  readonly title = 'Tokamak'

  protected override draw({across, age, angle, clock, out, rim, swirl, wane}: Field) {
    const tube = out.mul(0.045).add(0.09).add(wane.mul(0.16))
    const violet = shifted(swirl, 0.75).mul(1.3)
    let light: V3 = vec3(0)
    let heat: F = float(0)
    for (let rope = 0; rope < 5; rope++) {
      const wound = angle.mul(rope % 2 ? 5 : 6).add(clock.mul(rope % 2 ? 7 : -5.5)).add(rope * 1.257 + 0.3)
      const kink = noise(around(angle, 4.2, clock.mul(1.9).add(rope * 5))).mul(0.6).add(noise(around(angle, 12, clock.mul(3.3).add(rope * 9))).mul(0.24))
      const whip = noise(around(angle, 2.4, rope * 3 + 2)).max(0).mul(wane).mul(1.4)
      const near = cos(wound).mul(0.5).add(0.5)
      const off = across.sub(sin(wound).add(kink).mul(tube)).sub(whip)
      const thin = near.mul(0.007).add(0.006)
      const beads = noise(around(angle, 15, clock.mul(-8).add(rope * 7))).mul(0.5).add(0.75)
      heat = heat.add(bell(off, thin.mul(2.6)))
      light = light.add(mix(violet, rim, near).mul(bell(off, thin).mul(near.mul(0.7).add(0.45)).mul(beads).mul(2.7))).add(mix(violet, swirl, rope / 4).mul(bell(off, 0.05)).mul(0.42))
    }
    const touch = smoothstep(1.1, 2.6, heat)
    const flicker = noise(vec2(clock.mul(26), 3)).mul(0.15).add(0.95)
    return light.add(vec3(1).mul(touch.mul(2.4))).mul(flicker).mul(wane.oneMinus().pow(1.3)).mul(smoothstep(0, 0.06, age))
  }
}
