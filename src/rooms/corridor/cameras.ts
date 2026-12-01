import type {RoomCamera} from '../base/Room.ts'

import corridor from '#src/lib/gallery/corridor.ts'
import {lodgeWindow} from '#src/lib/gallery/lodge.ts'

import {meridian, meridianDial} from './lib/meridian.ts'

const localZ = (z: number) => z - corridor.center[1]

export default {
  overview: {
    position: [-0.67, 1.62, localZ(meridian.north + 0.12)],
    aim: {
      yaw: Math.PI - 0.115,
      pitch: 0.025,
    },
    fov: 61,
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
    position: [-0.76, 1.53, localZ(meridian.south - 0.16)],
    aim: {
      yaw: 0.13,
      pitch: 0.015,
    },
    fov: 58,
    ratio: 16 / 9,
  },
  dial: {
    position: [-1.52, 1.59, localZ(meridianDial.bay.z - 1.48)],
    aim: {
      yaw: -1.99,
      pitch: 0.02,
    },
    fov: 47,
    ratio: 16 / 9,
  },
  window: {
    position: [-1.46, 1.72, localZ(lodgeWindow.z + 2.36)],
    aim: {
      yaw: -0.93,
      pitch: 0.075,
    },
    fov: 58,
    ratio: 16 / 9,
  },
} satisfies Record<string, RoomCamera>
