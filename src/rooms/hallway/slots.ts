import type {RoomPortraitSlot} from '../base/Room.ts'

// Small works centered 1.8 m over their floors, low as the Hallway’s ceilings are: along the lower passage behind the dome a wide one between two portrait ones and two tall ones on the wall across, a wide one on the crossing’s north wall and two portrait ones on the west wall of the room over the solar hall.
export default {
  south_0: {
    wallId: 'south',
    ratio: '3:4',
    area: 7500,
    position: [-6.279, -1.4, 15.98],
    rotation: Math.PI,
  },
  south_1: {
    wallId: 'south',
    ratio: '16:9',
    area: 15_000,
    position: [-11.079, -1.4, 15.98],
    rotation: Math.PI,
  },
  south_2: {
    wallId: 'south',
    ratio: '3:4',
    area: 7500,
    position: [-15.879, -1.4, 15.98],
    rotation: Math.PI,
  },
  back_north_0: {
    wallId: 'back_north',
    ratio: '9:16',
    area: 7500,
    position: [-10.105, -1.4, 13.62],
    rotation: 0,
  },
  back_north_1: {
    wallId: 'back_north',
    ratio: '9:16',
    area: 7500,
    position: [-5.705, -1.4, 13.62],
    rotation: 0,
  },
  crossing_north_0: {
    wallId: 'crossing_north',
    ratio: '16:9',
    area: 15_000,
    position: [-4.01, 0.2, 8.42],
    rotation: 0,
  },
  west_0: {
    wallId: 'west',
    ratio: '3:4',
    area: 7500,
    position: [-18.332, 1.8, 5.25],
    rotation: Math.PI / 2,
  },
  west_1: {
    wallId: 'west',
    ratio: '3:4',
    area: 7500,
    position: [-18.332, 1.8, 1.75],
    rotation: Math.PI / 2,
  },
} satisfies Record<string, RoomPortraitSlot>
