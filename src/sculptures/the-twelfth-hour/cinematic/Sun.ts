import {smoothstep} from 'math'

import Sun from '../Sun.ts'

const {cos, sin} = Math

/** the same sun, with the fibers of its iris */
export default class extends Sun {
  protected override iris(isSimple: boolean, radius: number, angle: number) {
    if (isSimple) {
      return 0
    }
    const fiber = 0.5 + 0.5 * cos(34 * angle + sin(17 * angle) + 42 * radius)
    return 0.0045 * fiber ** 2 * smoothstep(0.031, 0.045, radius) * smoothstep(0.072, 0.057, radius)
  }
}
