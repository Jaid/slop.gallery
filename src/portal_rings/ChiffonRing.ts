import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {cos, float, floor, mix, sin, smoothstep, step, vec3} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'
import {jewels} from '#src/lib/gallery/fusion/trails/choice.ts'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, twinkle, unit} from './lib/patterns.ts'
import {bell, circle, turn} from './lib/ringNodes.ts'

/** The color of a ribbon by its number. */
const jewelOf = (ribbon: F): V3 => mix(vec3(...jewels[0]), mix(vec3(...jewels[1]), vec3(...jewels[2]), step(1.5, ribbon)), step(0.5, ribbon))
/** How far the braid has twisted at an angle, in radians. */
const coiled = (angle: F, clock: F) => angle.mul(5).sub(clock.mul(3.4)).add(noise(around(angle, 1.3, 2.2)).mul(1.5))
/** How far its ribbons swing out to both sides. */
const spread = (age: F, wane: F) => smoothstep(0, 0.7, age).mul(0.05).add(0.075).add(wane.mul(0.16))

export default class ChiffonRing extends PhasedRing {
  protected override readonly beyond = 1
  readonly description = 'A braid woven from veils. Three sheer ribbons of light twist round one another, barely there where they face you and burning bright where they turn on edge, with a fine weave that shimmers as they cross. They billow wider and wider until only a breath of color hangs in the air.'
  /** what they leave: the finest down, which drifts off in their colors */
  override readonly grains = [this.swarm(3600, mote => {
    const {age, clock, front, rim, roll, share, wane} = mote
    const angle = share.mul(turn)
    const ribbon = floor(roll(1).mul(3))
    const twist = coiled(angle, clock).add(ribbon.mul(turn / 3))
    const free = wane.sub(roll(2).mul(0.55)).max(0)
    const flown = free.mul(2).min(1)
    return {
      at: carried(around(angle, front.add(sin(twist).mul(spread(age, wane))).add(roll(3).sub(0.5).mul(0.05)), cos(twist).mul(0.1)), flown.mul(roll(4).mul(0.34).add(0.06)), clock.mul(0.8)),
      light: mix(jewelOf(ribbon), vec3(rim), roll(5).mul(0.4)).mul(twinkle(clock, roll(6), 18, 2).mul(0.7).add(0.5)).mul(smoothstep(0, 0.08, free)).mul(smoothstep(0.5, 0.1, free)).mul(2.1),
      size: 0.0094,
    }
  })]
  protected override readonly hush = 0.66
  readonly id = 'chiffon'
  override readonly lifetime = 1.3
  override readonly pace = 0.95
  override readonly reach = 1.05
  readonly title = 'Chiffon'
  protected override readonly waning = 0.44

  protected override draw(field: Field) {
    const {age, clock, front, rim, wane} = field
    const {across, air, angle, mist} = this.billowed(field, {
      stir: 0.4,
      wide: 0.75,
    })
    const coil = coiled(angle, clock)
    const swing = spread(age, wane)
    let light: V3 = vec3(0)
    for (const [index, jewel] of jewels.entries()) {
      const twist = coil.add(index * turn / 3)
      const folds = noise(around(angle.add(index * 2.1), 5, clock.mul(0.7).add(index * 4))).mul(0.5)
      const facing = sin(twist.add(index * 1.3).add(folds)).abs()
      const half = facing.mul(0.15).add(0.012).mul(smoothstep(0, 0.35, age).mul(0.7).add(0.3))
      const off = across.sub(sin(twist).mul(swing)).sub(folds.mul(0.03)).div(half)
      const inside = smoothstep(1.02, mix(0.9, 0.2, mist), off.abs())
      // The same light, squeezed into less width as the veil turns on edge.
      const dense = float(0.034).div(half).min(1.9)
      const weave = sin(off.mul(half).mul(620)).mul(0.5).add(0.5).mul(sin(angle.mul(700).add(off.mul(6))).mul(0.5).add(0.5)).mul(0.4).add(0.75)
      const hem = bell(off.abs().sub(0.96), 0.07).mul(0.75)
      const pleats = unit(noise(vec3(circle(angle, 9).add(index * 3), off.mul(2.1))).mul(1.4)).mul(0.8).add(0.35)
      const color = mix(vec3(...jewel), rim, dense.mul(0.18).min(0.4))
      light = light.add(color.mul(inside.mul(dense).mul(pleats).mul(weave).add(hem.mul(inside).mul(mist.oneMinus()))))
    }
    return {
      cover: bell(field.rho.sub(front), 0.3).mul(0.55).mul(wane.oneMinus().pow(1.4)).mul(smoothstep(0.98, 1.2, field.rho)),
      light: light.mul(air),
    }
  }
}
