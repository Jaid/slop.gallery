import type {Folds} from '../Gown.ts'

import {smoothstep} from 'math'

import Gown from '../Gown.ts'
import {bell} from '../places.ts'

const {abs, atan2, hypot, sin} = Math

/** the same nightgown with fine gathers, ruffled cuffs and the small creases of having been slept in */
export default class extends Gown {
  protected override drape(isSimple: boolean, t: number, angle: number) {
    const crumpled = isSimple ? 0 : 0.0016 * sin(23 * angle + 3 * sin(9 * t + angle)) * sin(31 * t + 2.5 * sin(5 * angle + 1)) * smoothstep(0.1, 0.25, t) * smoothstep(1, 0.9, t)
    return super.drape(isSimple, t, angle) + crumpled
  }

  protected override folds(isSimple: boolean): Folds {
    return isSimple ? super.folds(isSimple) : {
      deep: 0.024,
      gathers: [0.0065, 9],
      seam: 0.011,
      split: 0.3,
    }
  }

  protected override ruffle(isSimple: boolean, t: number, angle: number) {
    return isSimple ? 0 : 0.04 * sin(11 * angle) * smoothstep(0.93, 0.98, t)
  }

  protected override stitches(isSimple: boolean, t: number, angle: number) {
    if (isSimple) {
      return 0
    }
    const seam = 0.003 * bell(t - 0.2, 0.012)
    // Drawn together at the cuff, the cloth falls in gathers from there up the forearm.
    const gathers = 0.0022 * (abs(sin(6.5 * angle + sin(5 * t))) ** 0.7 - 0.6) * smoothstep(0.76, 0.89, t) * smoothstep(0.94, 0.92, t)
    return seam + gathers
  }

  protected override wrinkles(isSimple: boolean, along: number, around: number) {
    if (isSimple) {
      return super.wrinkles(isSimple, along, around)
    }
    const aside = 0.06 * around
    const distance = hypot(along, aside)
    const turn = atan2(aside, along)
    // Pushed together in the crook of the elbow, the cloth breaks into short folds that run away from there in all directions.
    const star = 0.0125 * (abs(sin(4 * turn + 0.7 * sin(3 * turn + 1) + 5 * distance)) ** 0.75 - 0.62) * smoothstep(0.006, 0.035, distance) * smoothstep(0.16, 0.06, distance)
    // Long shallow ones go on from them to the shoulder and to the cuff. Each rises and runs out again on its way.
    const height = 0.6 + 0.4 * sin(2 * around + 23 * along + 1)
    const long = 0.0085 * height * (abs(sin(2 * around + 7 * along + 0.7 * sin(around + 14 * along))) ** 0.75 - 0.62) * smoothstep(0.07, 0.16, distance)
    const small = 0.0009 * sin(3 * around - 88 * along + 2 * sin(2 * around))
    return star + long + small
  }
}
