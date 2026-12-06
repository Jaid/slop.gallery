import type {RoomCamera} from '../base/Room.ts'

export default {
  // Over the north end of the corner platform, looking west and a little south and down along the crossing behind the dome into the alcove off its south side.
  overview: {
    position: [2.14, 0.343, 8.739],
    aim: {
      yaw: 1.9508,
      pitch: -0.2173,
    },
    fov: 75,
    ratio: 16 / 9,
  },
} satisfies Record<string, RoomCamera>
