import type {RoomSpawn} from '../base/Room.ts'

import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'

export default {
  mezzanine: {
    position: [-3.98, salonMezzanine.floorY + 0.04, 5],
    yaw: -0.82,
    pitch: -0.08,
  },
  '': {
    position: [-5.4, 0.04, 5.7],
    yaw: -0.99,
    pitch: -0.03,
  },
} satisfies Record<string, RoomSpawn>
