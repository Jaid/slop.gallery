import type {Cut} from './Cloth.ts'

import Cartoon from '#src/lib/materials/Cartoon.ts'

/** A drawing at loom scale. Millimeters from the center, +y toward the sofa. */
export default class Draft extends Cartoon {
  mirror(half: () => void) {
    half()
    this.place(0, 0, half, 0, -1, 1)
  }

  outline(cut: Cut, inset: number) {
    const path = new Path2D
    for (const [x, y] of cut(inset)) {
      path.lineTo(x, y)
    }
    path.closePath()
    return path
  }

  turn(count: number, motif: (i: number) => void) {
    for (let i = 0; i < count; i++) {
      this.place(0, 0, () => motif(i), 360 * i / count)
    }
  }
}
