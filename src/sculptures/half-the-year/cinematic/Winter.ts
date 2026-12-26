import {bell} from '../Portrait.ts'
import {lowerTeeth} from '../Teeth.ts'
import Winter from '../Winter.ts'

const {hypot} = Math

/** The same skull, with the roots of its teeth showing through the jaw. */
export default class extends Winter {
  private readonly teeth = lowerTeeth()

  protected override roots(detail: number, x: number, d: number) {
    if (detail === 1) {
      return super.roots(detail, x, d)
    }
    return this.teeth.reduce((sum, tooth) => sum + 0.011 * bell(hypot(x - tooth.x, d - tooth.d), 0.62 * tooth.half), 0)
  }
}
