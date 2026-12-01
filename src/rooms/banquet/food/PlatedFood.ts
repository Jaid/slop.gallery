import type {BanquetPlate} from '#src/lib/gallery/banquet.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'

import {servedAt} from '#src/lib/gallery/banquet.ts'
import Curio from '#src/lib/gallery/curios/base/Curio.ts'

/** A single pickup, placed relative to the center of the plate that serves it. */
export default abstract class PlatedFood extends Curio {
  readonly position: Vec3
  readonly room = 'banquet'

  constructor(readonly plate: BanquetPlate, x = 0, z = 0, override readonly rotation: Vec3 = [0, 0, 0], lift = 0) {
    super()
    this.position = servedAt(plate, x, z, lift)
  }
}
