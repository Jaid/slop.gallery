import type {Field} from './base/PhasedRing.ts'
import type {V2, V3} from './lib/patterns.ts'

import {cos, exp, floor, fract, hash, log, mix, smoothstep, step, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {fbm, noise, ridge, shifted, stirred, twinkle, unit} from './lib/patterns.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** The nearest of the stars strewn one to a cell of a grid of `density` cells a radius: how far it is from here, in radii, and its fixed numbers. */
const starOf = (at: V2, density: number, salt: number) => {
  const grid = at.mul(density)
  const cell = floor(grid)
  // One number of its own, from its place in the grid, as whole numbers that are never negative.
  const seed = hash(cell.x.add(512).add(cell.y.add(512).mul(1024)).add(salt))
  const roll = (trait: number) => fract(seed.mul(trait * 97.31).add(trait * 0.618))
  return {
    distance: fract(grid).sub(vec2(roll(1), roll(2)).mul(0.6).add(0.2)).length().div(density),
    roll,
  }
}

export default class PinwheelRing extends PhasedRing {
  protected override readonly beyond = 1
  readonly description = 'The Pinwheel Galaxy, seen straight from above. Two arms leave the portal and split into more and finer ones, soft gas in the fusion’s color with dark lanes in it, pinprick stars by the thousand and glowing nurseries strung along them. It unwinds at the end, and its arms trail off into the dark.'
  readonly id = 'pinwheel'
  override readonly lifetime = 1.3
  override readonly pace = 0.8
  override readonly reach = 0.92
  readonly title = 'Pinwheel'
  protected override readonly waning = 0.46

  protected override draw(field: Field) {
    const {age, clock, out, rim, swirl, wane} = field
    const spread = wane.mul(0.5).add(1)
    const rho = field.rho.sub(1).div(spread).add(1)
    const across = rho.sub(1).div(out.max(0.02).mul(1.3))
    const turned = field.angle.sub(age.mul(1.15))
    const at = circle(turned, rho)
    const wander = noise(vec3(at.mul(1.4), 3)).mul(0.6).add(noise(vec3(at.mul(4.1), 9)).mul(0.17))
    // Wound tight as it leaves the rim, looser as it opens and nearly straight as it goes.
    const wound_ = exp(age.mul(-4)).mul(0.8).add(1).sub(wane.mul(0.22)).mul(4.3)
    const phase = turned.add(log(rho.max(0.5)).mul(wound_)).add(wander)
    const arm = cos(phase.mul(2)).mul(0.5).add(0.5).pow(2.2)
    // Further out, finer arms branch off between the two.
    const branch = cos(phase.mul(4).add(wander.mul(3)).add(0.7)).mul(0.5).add(0.5).pow(3).mul(smoothstep(0.24, 0.66, across))
    const twig = cos(phase.mul(7).sub(wander.mul(5))).mul(0.5).add(0.5).pow(4).mul(smoothstep(0.42, 0.95, across))
    const arms = arm.add(branch.mul(0.6)).add(twig.mul(0.42)).min(1.35)
    const clouds = unit(fbm(stirred(vec3(at.mul(3.2), clock.mul(0.1)), 0.3), 4).mul(1.45))
    const lanes = cos(phase.mul(2).add(0.86)).mul(0.5).add(0.5).pow(5).mul(1.1).add(ridge(noise(vec3(at.mul(6.4), 6))).mul(arms).mul(0.55)).min(1)
    const disk = smoothstep(-0.01, 0.07, across).mul(smoothstep(1.12, 0.42, across))
    const core = exp(across.max(0).mul(-6))
    const outer = mix(swirl.mul(1.1), shifted(swirl, 0.74).mul(1.15), smoothstep(0.25, 0.95, across.add(clouds.mul(0.2)).sub(0.1)))
    const gas = mix(rim, vec3(1, 0.84, 0.58), 0.4).mul(core.mul(0.95)).add(outer.mul(arms.mul(clouds.mul(1.25).add(0.3)).mul(1.25).add(0.05))).mul(lanes.mul(0.86).oneMinus())
    // Stars as fine as they get, most of them in the arms.
    let stars: V3 = vec3(0)
    for (const [density, salt, size, bright] of [[23, 0, 0.0044, 2], [43, 5000, 0.0031, 0.9]] as const) {
      const {distance, roll} = starOf(at, density, salt)
      const lit = step(roll(4), arms.mul(0.62).add(0.12))
      const glow = roll(5).pow(4)
      const goes = roll(6).mul(0.6).add(0.2)
      stars = stars.add(mix(rim, vec3(1), 0.5).mul(bell(distance, glow.mul(size * 0.8).add(size))).mul(glow.mul(bright * 1.6).add(bright * 0.24)).mul(lit).mul(twinkle(clock, roll(7), 15, 2).mul(0.5).add(0.7)).mul(smoothstep(goes.add(0.3), goes, wane)))
    }
    const nursery = starOf(at, 6, 9000)
    const burning = step(nursery.roll(4), arms.mul(0.6).sub(0.3)).mul(bell(nursery.distance, nursery.roll(5).mul(0.018).add(0.02)))
    const pink = mix(vec3(1.5, 0.3, 0.62), shifted(swirl, 0.4), 0.2).mul(burning.mul(0.9))
    const left = wane.oneMinus().pow(1.15)
    const thinning = smoothstep(wane.mul(1.25).sub(0.75), wane.mul(1.25).sub(0.1), clouds)
    return {
      cover: disk.mul(lanes.mul(0.24).add(0.62)).mul(left).mul(thinning),
      light: gas.add(pink).mul(thinning).mul(left).add(stars).mul(disk),
    }
  }
}
