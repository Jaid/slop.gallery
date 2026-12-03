import type {BanquetCourse} from '../../banquet.ts'
import type {Vec3} from '../../types.ts'

import {Euler} from 'three/webgpu'

import {banquetSettings, onBanquetPlate} from '../../banquet.ts'
import Curio from './Curio.ts'

/** A loose piece of food. Only its initial pose is relative to the plate; picking it up leaves the china behind. */
export default abstract class PlatedFood extends Curio {
  readonly position: Vec3
  readonly room = 'banquet'
  override readonly rotation: Vec3

  constructor(readonly course: BanquetCourse, offset: Vec3 = [0, 0, 0], {pitch = 0, yaw = 0} = {}) {
    super()
    this.position = onBanquetPlate(course, [offset[0], offset[1] + 0.002, offset[2]])
    const turn = new Euler(pitch, banquetSettings[course].yaw + yaw, 0, 'YXZ')
    turn.reorder('XYZ')
    this.rotation = [turn.x, turn.y, turn.z]
  }
}
