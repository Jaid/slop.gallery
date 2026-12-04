import type {GalleryRoomId} from '../../../../worlds/gallery/index.ts'
import type {Vec3} from '../../types.ts'

import Pickup from '../../pickups/Pickup.ts'

/** A one-off pickup with its own starting place in the gallery. */
export default abstract class Curio extends Pickup {
  abstract readonly position: Vec3
  abstract readonly room: GalleryRoomId
  readonly rotation: Vec3 = [0, 0, 0]
}
