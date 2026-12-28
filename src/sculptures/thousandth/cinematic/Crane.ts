import {smoothstep} from 'math'

import Crane from '../Crane.ts'
import tufts, {long} from './tufts.ts'

const {PI, sin} = Math
/** how many tufts of down there are around the neck */
const around = 18

/** the same bird in its down, with the bare warty skin on its crown */
export default class extends Crane {
  protected override down(isSimple: boolean, fromTail: number, toSkull: number, angle: number) {
    if (isSimple) {
      return 0
    }
    // They grow in uneven rows, or they would ring the neck like the ribs of a hose.
    const along = (fromTail + 0.021 * sin(3 * angle + 1) + 0.014 * sin(7 * angle + 9 * fromTail)) / long
    // The feathers cover them below, and they thin out toward the face.
    return tufts(along, angle / (2 * PI) * around, around) * smoothstep(1.3, 1.5, fromTail) * smoothstep(-0.02, 0.2, toSkull)
  }

  protected override lengthwise(detail: number) {
    return detail === 1 ? 1 : 3 * detail
  }

  protected override warts(isSimple: boolean, along: number, across: number) {
    return isSimple ? 1 : 1.1 + 0.16 * sin(64 * along + 2 * sin(23 * across)) * sin(41 * across + 1.5 * sin(31 * along))
  }
}
