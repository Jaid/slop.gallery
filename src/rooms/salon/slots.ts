import type {RoomPortraitSlot} from '../base/Room.ts'

import {wallPosition} from '#src/lib/placement/wallGeometry.ts'

import walls from './walls.ts'

/** A smaller work in each upstairs field, with the third west bay from the north left to the arch. */
function upperRow(wallId: 'upper_east' | 'upper_north' | 'upper_south' | 'upper_west', ratios: ReadonlyArray<RoomPortraitSlot['ratio'] | null>) {
  const wall = walls[wallId]
  const row: Record<string, RoomPortraitSlot> = {}
  for (const [i, ratio] of ratios.entries()) {
    if (!ratio) {
      continue
    }
    const u = wall.width * ((i + 0.5) / ratios.length - 0.5)
    row[`${wallId}_${i}`] = {
      wallId,
      ratio,
      area: 15_000,
      // Make a picture visible through the arch even on a lightly hung walk, after the Lobby’s own priority works.
      priority: wallId === 'upper_east' && i === 2 ? 25 : 0,
      position: wallPosition(wall, u, wall.center[1] + 1.84),
      rotation: wall.rotation,
    }
  }
  return row
}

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
  ...upperRow('upper_north', ['3:4', '16:9', '3:4']),
  ...upperRow('upper_east', ['1:1', '4:3', '4:3', '1:1']),
  ...upperRow('upper_south', ['3:4', '16:9', '3:4']),
  ...upperRow('upper_west', ['1:1', null, '4:3', '1:1']),
} satisfies Record<string, RoomPortraitSlot>
