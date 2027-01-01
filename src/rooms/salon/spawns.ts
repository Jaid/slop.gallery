import type {RoomSpawn} from '../base/Room.ts'

import roomOrigins from '#src/lib/gallery/layout.ts'
import {salonMezzanine, salonMezzanineDoor} from '#src/lib/gallery/salonMezzanine.ts'

export default {
  '': {
    position: [-5.4, 0.04, 5.7],
    yaw: -0.99,
    pitch: -0.03,
  },
  // Just through the doorway from the Lobby’s balcony, looking across the well.
  mezzanine: {
    position: [-salonMezzanine.size[0] / 2 + 0.9, salonMezzanine.floorY + 0.04, salonMezzanineDoor.z - roomOrigins.salon[2]],
    yaw: -1.2,
    pitch: -0.1,
  },
} satisfies Record<string, RoomSpawn>
