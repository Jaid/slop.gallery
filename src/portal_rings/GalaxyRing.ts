import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {abs, cos, exp, float, floor, fract, hash, log, mix, mx_noise_float, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, turn} from './lib/ringNodes.ts'

/** how many arms it has */
const arms = 2
/** how tightly its arms are wound once it has opened out: radians round for every time the radius grows by e */
const winding = 5.2
/** radians a second it turns, anticlockwise, its arms trailing */
const spin = 1.2

/** A spiral galaxy unwinds out of the rim, seen face on: two arms of glowing gas and young blue stars trail round the portal, lined with dust and dotted with pink nebulae, a haze of old stars between them, turning as it opens out. */
export default class GalaxyRing extends PortalRing {
  readonly description = 'A spiral galaxy unwinds out of the rim, seen face on, the portal its core: two arms of glowing gas trail round it, wound tight at first and loosening as it opens out, warm in the rim’s color inside and blue in the swirl’s outside, lined with lanes of dust along their inner edges, dotted with pink nebulae and clusters of young blue stars, a haze of faint old stars between them, all of it turning, its stars twinkling on after its gas has faded.'
  readonly id = 'galaxy'
  readonly lifetime = 1.3
  /** for the tips of its arms */
  override readonly pace = 0.8
  override readonly reach = 1.15
  readonly title = 'Galaxy'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, it winds up tight and sinks back into the rim.
    const ending = this.ending(inputs)
    const out = this.travelled(inputs).mul(float(1).sub(ending.mul(0.8)))
    /** across its disk: 0 on the rim, 1 at the tips of its arms */
    const across = rho.sub(1).div(out.max(0.02))
    const turned = angle.sub(age.mul(spin))
    const point = circle(turned, rho)
    // Its arms are spirals that keep their pitch all the way out, wound tight as they leave the rim and loosening as it opens out; they wander a little, as no galaxy’s are drawn with a compass.
    const wound = exp(age.mul(-4)).mul(0.7).add(1).add(ending.mul(1.5)).mul(winding)
    const wander = mx_noise_float(vec3(circle(turned, 1.5), rho.mul(1.6))).mul(0.45)
    const phase = turned.add(log(rho.max(0.5)).mul(wound)).add(wander).mul(arms)
    const arm = cos(phase).mul(0.5).add(0.5).pow(mix(2.6, 1.4, across.clamp(0, 1)))
    // Its gas is clumped, and lanes of dust lie dark along the inner edges of its arms, drawn out along them.
    const clumps = mx_noise_float(vec3(point.mul(5), 2.3)).mul(0.5).add(0.5)
    const lanes = float(1).sub(abs(mx_noise_float(vec3(circle(turned, 2.2), phase.mul(1.3)))))
    const dust = cos(phase.add(0.9)).mul(0.5).add(0.5).pow(3).mul(lanes.pow4()).mul(1.5).min(1)
    const disk = smoothstep(-0.02, 0.06, across).mul(smoothstep(1, 0.55, across))
    const warm = mix(rim, vec3(1, 0.86, 0.62), 0.5)
    const blue = mix(swirl, vec3(0.55, 0.72, 1), 0.5)
    const gas = mix(warm, blue, smoothstep(0.05, 0.6, across)).mul(arm.mul(clumps.mul(0.8).add(0.45)).mul(2.6).add(0.1)).mul(float(1).sub(dust.mul(0.8))).mul(exp(across.max(0).mul(-0.9))).mul(smoothstep(0, 0.3, across).mul(0.7).add(0.3))
    /** the nearest of the stars strewn one to a cell of a grid of `density` cells a radius, which turns with it: how far it is from here, in radii, and its rolls */
    const starOf = (density: number, salt: number) => {
      const grid = point.mul(density)
      const cell = floor(grid)
      // one roll of its own, from its place in the grid, as whole numbers that are never negative
      const seed = hash(cell.x.add(512).add(cell.y.add(512).mul(1024)).add(salt))
      const roll = (trait: number) => fract(seed.mul(trait * 97.31).add(trait * 0.618))
      return {
        distance: fract(grid).sub(vec2(roll(1), roll(2)).mul(0.6).add(0.2)).length().div(density),
        roll,
      }
    }
    // Stars by the thousand, thickest along its arms, a few of them bright, twinkling.
    const star = starOf(15, 0)
    const twinkle = sin(clock.mul(star.roll(6).mul(9).add(6)).add(star.roll(7).mul(turn))).mul(0.25).add(0.75)
    const shown = step(star.roll(4), arm.mul(0.8).add(0.1))
    const bright = star.roll(5).pow(3)
    const stars = bell(star.distance, bright.mul(0.008).add(0.008)).mul(bright.mul(4).add(0.8)).mul(shown).mul(twinkle)
    // Nebulae glow pink and clusters of young stars blue along its arms.
    const knot = starOf(5.5, 7000)
    const lit = step(knot.roll(4), arm.mul(0.95).sub(0.3))
    const nebula = bell(knot.distance, knot.roll(5).mul(0.02).add(0.022)).mul(lit)
    const hue = mix(vec3(1, 0.36, 0.56), vec3(0.6, 0.78, 1), step(0.5, knot.roll(6)))
    const starlight: Node<'vec3'> = mix(blue, vec3(1), 0.7).mul(stars.mul(3.6)).add(hue.mul(nebula.mul(2.4)))
    return gas.mul(this.left(inputs, 0.9)).add(starlight.mul(this.left(inputs, 1.1))).mul(disk).mul(smoothstep(0, 0.05, age)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
