import type {RoomCamera} from '../base/Room.ts'

import {vesper, vesperOrbPedestals} from '#src/lib/gallery/vesper.ts'

// Keep the close-up on the third pedestal as the ring gains exhibits. Room cameras use room-local coordinates.
const [orbX, , orbZ] = vesperOrbPedestals[2].position

export default {
  overview: {
    position: [-5.105, 5.096, 11.233],
    aim: {
      yaw: -0.8023,
      pitch: -0.2636,
    },
    fov: 70,
    ratio: 16 / 9,
  },
  floor: {
    position: [-0.83, 0.47, -11.09],
    aim: {
      yaw: -2.8,
      pitch: 0.09,
    },
    fov: 70,
    ratio: 16 / 9,
  },
  orbs: {
    position: [-4.5, 3.2, 2],
    aim: {
      yaw: -0.57,
      pitch: -0.35,
    },
    fov: 30,
    ratio: 16 / 9,
  },
  orb: {
    position: [orbX - vesper.center[0] - 0.86, 1.9, orbZ - vesper.center[1] + 0.67],
    aim: {
      yaw: -0.9536,
      pitch: -0.3636,
    },
    fov: 30,
    ratio: 1,
  },
} satisfies Record<string, RoomCamera>
