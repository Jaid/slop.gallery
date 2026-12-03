import type {banquetPlates} from '../../banquet.ts'
import type {Vec3} from '../../types.ts'

import {onBanquetPlate} from '../../banquet.ts'
import Curio from '../base/Curio.ts'

/** A loose serving, independent of the china under it. Offsets in the plate’s plane allow several pieces on one plate. */
export default abstract class BanquetFood extends Curio {
  readonly position: Vec3
  readonly room = 'banquet'
  override readonly rotation: Vec3

  constructor(plate: keyof typeof banquetPlates, yaw: number, x = 0, z = 0) {
    super()
    this.position = onBanquetPlate(plate, x, z)
    this.rotation = [0, yaw, 0]
  }
}
