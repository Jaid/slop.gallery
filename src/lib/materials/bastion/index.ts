import type {Wall} from '../../placement/wallGeometry.ts'
import type {castleStone} from '../castleStone.ts'
import type {Node} from 'three/webgpu'

import ashlar from './ashlar.ts'
import {masonry} from './masonry.ts'

export type Stone = ReturnType<typeof castleStone> & {
  normal?: Node<'vec3'>
}

/** The ashlar of the Bastion, both its dry work, whose courses run on from wall to wall, and the paving that holds water. */
export const bastionStone = (walls: ReadonlyArray<Wall> = []): Stone => ashlar(masonry(walls))
