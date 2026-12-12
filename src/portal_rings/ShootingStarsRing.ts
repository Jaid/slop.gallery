import type {RingInputs} from './base/PortalRing.ts'

import {cos, exp, float, hash, mix, mod, smoothstep, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, coasted, turn} from './lib/ringNodes.ts'

/** how many stars shoot out of the rim */
const stars = 24

/** Stars shoot out of the rim, as of a drop landing, each as fast and as far as its own: streaking while they are fast and slowing into a point of light, over a scalloped crown at their roots. */
export default class ShootingStarsRing extends PortalRing {
  readonly description = 'Like a splash crown: 24 stars shoot out of the rim, each as fast and as far as its own, streaking while they are fast and slowing into a point of light, over a scalloped crown at their roots that is gone within half a second.'
  readonly id = 'shooting-stars'
  /** as long as the last of the stars shines */
  readonly lifetime = 1.05
  /** an average star’s, each shooting out as fast and as far as its own */
  override readonly pace = 0.925
  override readonly reach = 1.125
  readonly title = 'Shooting Stars'

  glow(inputs: RingInputs) {
    const {age, angle, life, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, they burn out, their streaks shrinking into dwindling points.
    const ending = this.ending(inputs)
    const around = angle.div(turn).mul(stars)
    const cell = around.round()
    /** which star, the same on both sides of where the angle wraps round */
    const star = mod(cell.add(stars), stars)
    const roll = (salt: number) => hash(star.add(salt * stars))
    const launch = speed.mul(roll(1).mul(0.75).add(0.55))
    const reach = roll(2).mul(0.85).add(0.7)
    const tip = coasted(age, launch, reach).add(1)
    /** how fast it runs out now, in radii per second, which draws it out into a streak */
    const pace = launch.mul(exp(age.mul(launch).div(reach).negate()))
    const tail = tip.sub(pace.mul(0.22).add(0.08).mul(float(1).sub(ending))).max(1)
    /** 0 at its tail, 1 at its tip */
    const along = rho.sub(tail).div(tip.sub(tail).max(0.001)).clamp(0, 1)
    /** across it, in radii: each leans a little off the middle of its share of the rim */
    const sideways = around.sub(cell).sub(roll(3).sub(0.5).mul(0.5)).mul(turn / stars).mul(rho)
    const width = roll(4).mul(0.02).add(0.025).mul(float(1).sub(ending.mul(0.7)))
    const streak = bell(sideways, width.mul(along.mul(0.6).add(0.25))).mul(along.pow(1.2)).mul(smoothstep(tail, tail.add(0.03), rho)).mul(smoothstep(tip.add(0.01), tip.sub(0.01), rho))
    const point = bell(vec2(rho.sub(tip), sideways).length(), width.mul(1.25))
    // Each fades out by a time of its own, the last as its life ends.
    const stretch = life.div(this.lifetime)
    const shining = float(1).sub(smoothstep(stretch.mul(0.3), roll(5).mul(0.35).add(this.lifetime - 0.35).mul(stretch), age))
    // the crown they rise from, scalloped between them, gone quickly
    const crest = coasted(age, speed.mul(0.6), 0.45).add(1)
    const crenels = cos(angle.mul(stars)).mul(0.5).add(0.5)
    const scallops = bell(rho.sub(crest).sub(crenels.mul(0.05)), 0.03).mul(crenels.mul(0.6).add(0.4)).mul(float(1).sub(smoothstep(0.1, 0.5, age)))
    return mix(swirl, rim, along).mul(streak).mul(6).add(mix(rim, vec3(1), 0.4).mul(point).mul(5)).mul(shining).add(rim.mul(scallops).mul(3)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
