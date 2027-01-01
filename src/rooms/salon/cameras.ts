import type {RoomCamera} from '../base/Room.ts'

export default {
  overview: {
    position: [-4.907, 3.184, 7.219],
    aim: {
      yaw: -0.6775,
      pitch: -0.1956,
    },
    fov: 80,
    ratio: 16 / 9,
  },
  overlook: {
    position: [-4.2, 7.9, 6.9],
    aim: {
      yaw: -0.62,
      pitch: -0.12,
    },
    fov: 80,
    ratio: 16 / 9,
  },
  sculpture: {
    position: [0, 1.693, 10.438],
    aim: {
      yaw: 0,
      pitch: 0,
    },
    fov: 30,
    ratio: 1,
  },
} satisfies Record<string, RoomCamera>
