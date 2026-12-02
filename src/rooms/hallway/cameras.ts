import type {RoomCamera} from '../base/Room.ts'

import {hallway} from '#src/lib/gallery/hallway.ts'

export default {
  approach: {
    position: [0.6, 1.65, hallway.deck.elbow - hallway.origin[2] - 0.6],
    aim: {
      yaw: 0.057,
      pitch: 0.013,
    },
    fov: 72,
    ratio: 16 / 9,
  },
} satisfies Record<string, RoomCamera>
