import type {RoomCamera} from '../base/Room.ts'

import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'

export default {
  overview: {
    position: [-3.798, 4.067, -19.342],
    aim: {
      yaw: -2.8403,
      pitch: -0.2336,
    },
    fov: 80,
    ratio: 16 / 9,
  },
  floor: {
    position: [-6.13, 0.9, 19.29],
    aim: {
      yaw: -0.46,
      pitch: 0.05,
    },
    fov: 75,
    ratio: 16 / 9,
  },
  balcony_overview: {
    position: [-5.9, lobbyBalcony.floorY + 1.75, -18.3],
    aim: {
      yaw: -2.72,
      pitch: -0.07,
    },
    fov: 72,
    ratio: 16 / 9,
  },
  chandeliers: {
    position: [-2.929, 7.842, -8.882],
    aim: {
      yaw: -2.196,
      pitch: 0.3312,
    },
    fov: 80,
    ratio: 16 / 9,
  },
  fountain: {
    position: [-7.693, 2.4, -1.583],
    aim: {
      yaw: -1.7942,
      pitch: -0.0196,
    },
    fov: 50,
    ratio: 1,
  },
} satisfies Record<string, RoomCamera>
