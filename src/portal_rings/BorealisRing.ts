import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {exp, float, max, mix, sin, smoothstep, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, ridge, shifted, unit} from './lib/patterns.ts'

/** The color of an aurora so high over its border: a crimson hem, the portal’s color and a violet that loses itself in the dark. */
const tinted = (height: F, swirl: Field['swirl'], rim: Field['rim']) => mix(mix(mix(shifted(swirl, 0.9).mul(1.5), rim.mul(1.35), smoothstep(-0.03, 0.02, height)), swirl.mul(1.35), smoothstep(0.02, 0.2, height)), shifted(swirl, 0.62).mul(0.95), smoothstep(0.24, 0.85, height))

export default class BorealisRing extends PhasedRing {
  readonly description = 'The northern lights as long exposures show them. Three curtains hang one behind the other, each pleated into folds and made of hundreds of fine rays, with a crimson hem, the portal’s color above it and violet tips that fade into a sky gone dark around them.'
  override readonly hush = 0.3
  readonly id = 'borealis'
  override readonly lifetime = 1.3
  override readonly pace = 0.75
  override readonly reach = 0.72
  readonly title = 'Borealis'

  protected override draw({age, angle, clock, front, rho, rim, swirl, wane}: Field) {
    let light: V3 = vec3(0)
    let sky: F = float(0)
    for (const [index, [offset, fold, bright]] of [[0, 0.19, 1], [0.2, 0.25, 0.66], [0.42, 0.3, 0.4]].entries()) {
      const drift = clock.mul(0.5).add(index * 7.3)
      const pleat = noise(around(angle, 1.9 + index * 0.4, drift)).mul(fold).add(noise(around(angle, 5.4, drift.mul(1.7))).mul(fold * 0.34)).add(sin(angle.mul(13 + index * 4).add(clock.mul(2.1)).add(index)).mul(0.012))
      const height = rho.sub(front.add(offset)).sub(pleat)
      // Where the curtain turns edge on, more of it stands behind a point.
      const bend = noise(around(angle.add(0.035), 1.9 + index * 0.4, drift)).mul(fold).add(noise(around(angle.add(0.035), 5.4, drift.mul(1.7))).mul(fold * 0.34)).sub(noise(around(angle, 1.9 + index * 0.4, drift)).mul(fold)).sub(noise(around(angle, 5.4, drift.mul(1.7))).mul(fold * 0.34)).abs()
      const dense = bend.mul(22).add(0.62).min(1.7)
      const along = angle.add(pleat.mul(0.35)).add(clock.mul(0.05 * (index % 2 ? -1 : 1)))
      const rays = ridge(noise(around(along, 17, clock.mul(0.9).add(index * 3))), 2.4).mul(0.62).add(ridge(noise(around(along, 46, clock.mul(1.3).add(index * 5))), 2.4).mul(0.5)).add(0.12)
      const tall = unit(noise(around(along, 6, clock.mul(0.6).add(index * 11))).mul(1.4)).mul(0.62).add(0.24).mul(smoothstep(0, 0.4, age).mul(0.65).add(0.35))
      const fades = noise(around(angle, 3, index * 9 + 2)).mul(0.5).add(0.5)
      const left = smoothstep(fades.mul(0.7).add(0.32), fades.mul(0.7), wane)
      const curtain = smoothstep(-0.022, 0.012, height).mul(exp(height.max(0).div(tall).mul(-1.9))).mul(rays).mul(dense).mul(left)
      light = light.add(tinted(height, swirl, rim).mul(curtain.mul(bright * 1.75)))
      sky = max(sky, exp(height.abs().mul(-1.9)).mul(left))
    }
    const outside = smoothstep(0.98, 1.2, rho)
    return {
      cover: sky.mul(0.66).mul(outside).mul(smoothstep(0, 0.15, age)),
      light: light.mul(smoothstep(0.98, 1.1, rho)),
    }
  }
}
