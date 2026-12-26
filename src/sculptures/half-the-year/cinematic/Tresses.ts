import Tresses from '../Tresses.ts'

const {cos, PI, sin} = Math

/** The same locks, combed into strands within their flutes. */
export default class extends Tresses {
  protected override strands(simple: boolean, hair: number, angle: number, t: number) {
    if (simple) {
      return super.strands(true, hair, angle, t)
    }
    return 0.026 * cos(6 * PI * hair + 1.3 * sin(angle * 2 + t * 9)) + 0.019 * cos(12 * PI * hair + sin(5 * t + angle))
  }
}
