import type {RoomPortraitSlot} from '../base/Room.ts'

import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

/** the middle of the works upstairs, so high that they fill the frames of the fresco together with the name plates under them */
const upperY = salonMezzanine.floorY + 1.98
const upperX = salonMezzanine.size[0] / 2 - hangingOffset
const upperZ = salonMezzanine.size[1] / 2 - hangingOffset

// One row of works all round, centered 2.8 m over the floor, high enough that every name plate clears the wainscot’s chair rail by more than a hand’s width: on the north wall a tall work between two portrait ones, on the east wall a wide one in the middle, then a tall and a portrait one toward each end, a wide one either side of the arch to the Banquet and a tall one either side of the window into the Lobby. Upstairs, one in the middle of every panel of the fresco.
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
  upper_north_0: {
    wallId: 'upper_north',
    ratio: '3:4',
    area: 7500,
    position: [-3.337, upperY, -upperZ],
    rotation: 0,
  },
  upper_north_1: {
    wallId: 'upper_north',
    ratio: '16:9',
    area: 15_000,
    position: [0, upperY, -upperZ],
    rotation: 0,
  },
  upper_north_2: {
    wallId: 'upper_north',
    ratio: '3:4',
    area: 7500,
    position: [3.337, upperY, -upperZ],
    rotation: 0,
  },
  upper_east_0: {
    wallId: 'upper_east',
    ratio: '4:3',
    area: 15_000,
    position: [upperX, upperY, -6.004],
    rotation: -Math.PI / 2,
  },
  upper_east_1: {
    wallId: 'upper_east',
    ratio: '1:1',
    area: 15_000,
    position: [upperX, upperY, -2.001],
    rotation: -Math.PI / 2,
  },
  upper_east_2: {
    wallId: 'upper_east',
    ratio: '1:1',
    area: 15_000,
    // Across the well from the doorway, it draws visitors over from the Lobby’s balcony.
    priority: 50,
    position: [upperX, upperY, 2.001],
    rotation: -Math.PI / 2,
  },
  upper_east_3: {
    wallId: 'upper_east',
    ratio: '4:3',
    area: 15_000,
    position: [upperX, upperY, 6.004],
    rotation: -Math.PI / 2,
  },
  upper_south_0: {
    wallId: 'upper_south',
    ratio: '3:4',
    area: 7500,
    position: [3.337, upperY, upperZ],
    rotation: Math.PI,
  },
  upper_south_1: {
    wallId: 'upper_south',
    ratio: '4:3',
    area: 15_000,
    position: [0, upperY, upperZ],
    rotation: Math.PI,
  },
  upper_south_2: {
    wallId: 'upper_south',
    ratio: '3:4',
    area: 7500,
    position: [-3.337, upperY, upperZ],
    rotation: Math.PI,
  },
  upper_west_0: {
    wallId: 'upper_west',
    ratio: '3:4',
    area: 7500,
    position: [-upperX, upperY, 5.853],
    rotation: Math.PI / 2,
  },
  upper_west_1: {
    wallId: 'upper_west',
    ratio: '1:1',
    area: 15_000,
    position: [-upperX, upperY, -1.776],
    rotation: Math.PI / 2,
  },
  upper_west_2: {
    wallId: 'upper_west',
    ratio: '4:3',
    area: 15_000,
    position: [-upperX, upperY, -5.929],
    rotation: Math.PI / 2,
  },
} satisfies Record<string, RoomPortraitSlot>
