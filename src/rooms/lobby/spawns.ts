import type {RoomSpawn} from '../base/Room.ts'

import {hallwayOrigin} from '#src/lib/gallery/hallway.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'

export default {
  balcony: {
    position: [hallwayOrigin[0], hallwayOrigin[1] + 0.04, hallwayOrigin[2] - roomOrigins.lobby[2] - 1.5],
    yaw: 0.29,
    pitch: -0.06,
  },
  balcony_west: {
    position: [-hallwayOrigin[0], hallwayOrigin[1] + 0.04, hallwayOrigin[2] - roomOrigins.lobby[2] - 1.5],
    yaw: -0.29,
    pitch: -0.06,
  },
  // Just inside the north entrance, looking south past the glass floor, 18° toward the east.
  '': {
    position: [-3, 0.04, -18.3],
    yaw: -0.9 * Math.PI,
    pitch: 0,
  },
  center: {
    position: [-5.8, 0.04, 6.2],
    yaw: -0.74,
    pitch: 0.03,
  },
} satisfies Record<string, RoomSpawn>
