import {smoothstep} from 'math'

import Head from '../Head.ts'

const {abs, floor, PI, sin} = Math

/** the same head with strands in its hair and finer lashes */
export default class extends Head {
  protected override depth(isSimple: boolean) {
    return isSimple ? super.depth(isSimple) : 0.018
  }

  protected override lashes(isSimple: boolean) {
    return isSimple ? super.lashes(isSimple) : 1
  }

  protected override strands(isSimple: boolean, place: number, down: number) {
    if (isSimple) {
      return 0
    }
    const u = place - floor(place)
    return 0.0075 * (abs(sin(PI * (4 * u + 0.3 * sin(PI * u) * sin(5 * down + floor(place))))) ** 0.8 - 0.6) * smoothstep(0.2, 0.5, down)
  }
}
