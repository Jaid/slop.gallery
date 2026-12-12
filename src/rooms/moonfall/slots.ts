import type {RoomPortraitSlot} from '../base/Room.ts'

// Large works on the two walls without an opening, centered 3.2 m over the floor round the crater: on the south wall two tall ones between two wide ones, on the west wall a tall one between two portrait ones.
export default {
  south_0: {
    wallId: 'south',
    ratio: '16:9',
    area: 60_000,
    position: [9, 3.2, 13.78],
    rotation: Math.PI,
  },
  south_1: {
    wallId: 'south',
    ratio: '9:16',
    area: 60_000,
    position: [3.5, 3.2, 13.78],
    rotation: Math.PI,
  },
  south_2: {
    wallId: 'south',
    ratio: '9:16',
    area: 60_000,
    position: [-3.5, 3.2, 13.78],
    rotation: Math.PI,
  },
  south_3: {
    wallId: 'south',
    ratio: '16:9',
    area: 60_000,
    position: [-9, 3.2, 13.78],
    rotation: Math.PI,
  },
  west_0: {
    wallId: 'west',
    ratio: '3:4',
    area: 60_000,
    position: [-13.78, 3.2, 8],
    rotation: Math.PI / 2,
  },
  west_1: {
    wallId: 'west',
    ratio: '9:16',
    area: 60_000,
    position: [-13.78, 3.2, 0],
    rotation: Math.PI / 2,
  },
  west_2: {
    wallId: 'west',
    ratio: '3:4',
    area: 60_000,
    position: [-13.78, 3.2, -8],
    rotation: Math.PI / 2,
  },
} satisfies Record<string, RoomPortraitSlot>
