import Bed from '../Bed.ts'
import {bell} from '../places.ts'

const {sin} = Math

/** the same bed, with finer creases in the hollow of its pillow */
export default class extends Bed {
  protected override creases(isSimple: boolean, turn: number, near: number) {
    const fine = isSimple ? 0 : 0.0028 * sin(23 * turn + 2 * sin(5 * turn) + 3 * near) * bell(near - 1.05, 0.42)
    return super.creases(isSimple, turn, near) + fine
  }
}
