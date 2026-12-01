import type {RoomCamera} from '../base/Room.ts'

import corridor from '#src/lib/gallery/corridor.ts'
import {corridorHall} from '#src/lib/gallery/corridorHall.ts'

const offset = (z: number) => z - corridor.center[1]
export default {
  overview: {
    position: [0.19, 1.49, offset(corridorHall.north + 1.01)],
    aim: {
      yaw: Math.PI - 0.065,
      pitch: 0.011,
    },
    fov: 63,
    ratio: 16 / 9,
  },
  stairs: {
    position: [-1.783, 1.474, 26.227],
    aim: {
      yaw: -2.0531,
      pitch: 0.1252,
    },
    fov: 60,
    ratio: 16 / 9,
  },
  tunnel: {
    position: [-0.08, 1.52, offset(corridorHall.south - 0.94)],
    aim: {
      yaw: -0.025,
      pitch: 0.018,
    },
    fov: 64,
    ratio: 16 / 9,
  },
  window: {
    position: [-1.2, 1.7, offset(corridorHall.window + 1.65)],
    aim: {
      yaw: -1.13,
      pitch: 0.024,
    },
    fov: 59,
    ratio: 16 / 9,
  },
  sign: {
    position: [-1.24, 1.78, offset(corridorHall.meridian + 1.45)],
    aim: {
      yaw: -1.187,
      pitch: -0.122,
    },
    fov: 63,
    ratio: 16 / 9,
  },
  meridian: {
    position: [1.01, 1.67, offset(corridorHall.meridian + 2.63)],
    aim: {
      yaw: 0.81,
      pitch: -0.08,
    },
    fov: 69,
    ratio: 16 / 9,
  },
} satisfies Record<string, RoomCamera>
