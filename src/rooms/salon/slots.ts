import type {RoomPortraitSlot} from '../base/Room.ts'

// One row of works all round, centered 2.8 m over the floor, high enough that every name plate clears the wainscot’s chair rail by more than a hand’s width: on the north wall a tall work between two portrait ones, on the east wall a wide one in the middle, then a tall and a portrait one toward each end, a wide one either side of the arch to the Banquet and a tall one either side of the window into the Lobby.
export default {
  north_0: {
    wallId: 'north',
    ratio: '3:4',
    area: 15_000,
    position: [-3.4, 2.8, -7.78],
    rotation: 0,
  },
  north_1: {
    wallId: 'north',
    ratio: '9:16',
    area: 30_000,
    position: [0, 2.8, -7.78],
    rotation: 0,
  },
  north_2: {
    wallId: 'north',
    ratio: '3:4',
    area: 15_000,
    position: [3.4, 2.8, -7.78],
    rotation: 0,
  },
  east_0: {
    wallId: 'east',
    ratio: '3:4',
    area: 15_000,
    position: [5.78, 2.8, -5.6],
    rotation: -Math.PI / 2,
  },
  east_1: {
    wallId: 'east',
    ratio: '9:16',
    area: 15_000,
    position: [5.78, 2.8, -3],
    rotation: -Math.PI / 2,
  },
  east_2: {
    wallId: 'east',
    ratio: '16:9',
    area: 30_000,
    position: [5.78, 2.8, 0],
    rotation: -Math.PI / 2,
  },
  east_3: {
    wallId: 'east',
    ratio: '9:16',
    area: 15_000,
    position: [5.78, 2.8, 3],
    rotation: -Math.PI / 2,
  },
  east_4: {
    wallId: 'east',
    ratio: '3:4',
    area: 15_000,
    position: [5.78, 2.8, 5.6],
    rotation: -Math.PI / 2,
  },
  south_0: {
    wallId: 'south',
    ratio: '16:9',
    area: 15_000,
    position: [3.6, 2.8, 7.78],
    rotation: Math.PI,
  },
  south_1: {
    wallId: 'south',
    ratio: '16:9',
    area: 15_000,
    position: [-3.6, 2.8, 7.78],
    rotation: Math.PI,
  },
  west_0: {
    wallId: 'west',
    ratio: '9:16',
    area: 15_000,
    position: [-5.78, 2.8, 5.95],
    rotation: Math.PI / 2,
  },
  west_1: {
    wallId: 'west',
    ratio: '9:16',
    area: 15_000,
    position: [-5.78, 2.8, -5.95],
    rotation: Math.PI / 2,
  },
} satisfies Record<string, RoomPortraitSlot>
