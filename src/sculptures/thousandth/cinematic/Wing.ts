import type {Finish} from '../feather.ts'

import {smoothstep} from 'math'

import Wing from '../Wing.ts'
import comb from './barbs.ts'
import tufts, {long} from './tufts.ts'

const {PI, sin} = Math
/** how many tufts of down there are around the arm */
const around = 24

/** the same wing with down on its arm and barbs in its feathers */
export default class extends Wing {
  protected override down(isSimple: boolean, t: number, angle: number) {
    if (isSimple) {
      return 0
    }
    const along = (t * this.line.length + 0.02 * sin(3 * angle + 1) + 0.012 * sin(5 * angle + 8 * t)) / long
    return tufts(-along, angle / (2 * PI) * around, around) * smoothstep(0, 0.1, t) * smoothstep(1, 0.93, t)
  }

  protected override fineness(detail: number) {
    return detail === 1 ? super.fineness(detail) : {
      around: 2 * detail,
      lengthwise: 3 * detail,
    }
  }

  protected override finish(isSimple: boolean, seed: number, length: number, breadth: number): Finish {
    // The first ones are the flight feathers, whose barbs show the best.
    return isSimple ? {} : comb(seed, length, breadth, 1, seed < 100 ? {
      across: 1.5,
      along: 3,
    } : {
      across: 1,
      along: 2,
    })
  }
}
