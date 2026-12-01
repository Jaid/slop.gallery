import type {RoomCamera} from '../base/Room.ts'

import corridor, {soundingHall} from '#src/lib/gallery/corridor.ts'

export default {
  shallows: {
    position: [0.4, 1.55, soundingHall.north - corridor.center[1] + 0.15],
    aim: {
      yaw: Math.PI * 178 / 180,
      pitch: Math.PI / 60,
    },
    fov: 69,
    ratio: 16 / 9,
  },
  abyss: {
    position: [-1.2, 1.55, soundingHall.south - corridor.center[1] - 1.6],
    aim: {
      yaw: -Math.PI * 39 / 180,
      pitch: 0,
    },
    fov: 82,
    ratio: 16 / 9,
  },
  overview: {
    position: [1.613, 1.363, -31.903],
    aim: {
      yaw: -2.5871,
      pitch: 0,
    },
    fov: 80,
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
    position: [0, 1.16, 28.024],
    aim: {
      yaw: 0,
      pitch: 0,
    },
    fov: 100,
    ratio: 16 / 9,
  },
  window: {
    position: [0.377, 2.349, -19.854],
    aim: {
      yaw: -0.8839,
      pitch: -0.1888,
    },
    fov: 70,
    ratio: 16 / 9,
  },
} satisfies Record<string, RoomCamera>
