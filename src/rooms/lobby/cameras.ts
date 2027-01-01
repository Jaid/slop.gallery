import type {RoomCamera} from '../base/Room.ts'

export default {
  overview: {
    position: [-4.236, 7.711, -19.946],
    aim: {
      yaw: -2.7912,
      pitch: -0.206,
    },
    fov: 60,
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
  chandeliers: {
    position: [-2.929, 7.842, -8.882],
    aim: {
      yaw: -2.196,
      pitch: 0.3312,
    },
    fov: 80,
    ratio: 16 / 9,
  },
  // The wall beside the arch into the Vesper, from the height of a visitor’s eyes.
  wall: {
    position: [-2.366, 1.62, 8.331],
    aim: {
      yaw: 1.4941,
      pitch: 0.2408,
    },
    fov: 65,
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
