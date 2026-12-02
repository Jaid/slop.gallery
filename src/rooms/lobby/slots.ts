import type {RoomPortraitSlot} from '../base/Room.ts'

import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {vaultBays} from '#src/lib/gallery/lobbyVault.ts'
import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

import walls from './walls.ts'

// Fill the original galleries first. The smaller bays are available for hanging more works without moving the default collection.
const balconySlots = Object.fromEntries((['upper_east', 'upper_west'] as const).flatMap(wallId => {
  const {center, rotation} = walls[wallId]
  return vaultBays().map(([north, south], index) => [`${wallId}_${index}`, {
    wallId,
    ratio: (['3:2', '1:1', '2:3'] as const)[index % 3],
    area: lobbyBalcony.portraitArea,
    priority: -100,
    position: [center[0] + Math.sin(rotation) * hangingOffset, lobbyBalcony.floorY + 1.55, (north + south) / 2],
    rotation,
  } satisfies RoomPortraitSlot])
}))

export default {
  ...balconySlots,
  north_0: {
    wallId: 'north',
    ratio: '2:3',
    area: 30_000,
    position: [-3.6, 2.7, -19.78],
    rotation: 0,
  },
  north_1: {
    wallId: 'north',
    ratio: '2:3',
    area: 30_000,
    position: [3.6, 2.7, -19.78],
    rotation: 0,
  },
  east_0: {
    wallId: 'east',
    ratio: '2:3',
    area: 30_000,
    priority: 100,
    position: [7.78, 2.7, 9.2],
    rotation: -Math.PI / 2,
  },
  west_0: {
    wallId: 'west',
    ratio: '2:3',
    area: 30_000,
    priority: 100,
    position: [-7.78, 2.7, 9.2],
    rotation: Math.PI / 2,
  },
  south_0: {
    wallId: 'south',
    ratio: '1:1',
    area: 60_000,
    position: [4.6, 2.7, 19.78],
    rotation: Math.PI,
  },
  south_1: {
    wallId: 'south',
    ratio: '1:1',
    area: 60_000,
    position: [-4.6, 2.7, 19.78],
    rotation: Math.PI,
  },
  extension_east_0: {
    wallId: 'extension_east',
    ratio: '3:2',
    area: 30_000,
    priority: 100,
    position: [7.78, 2.7, 0],
    rotation: -Math.PI / 2,
  },
  extension_west_0: {
    wallId: 'extension_west',
    ratio: '3:2',
    area: 30_000,
    priority: 100,
    position: [-7.78, 2.7, 0],
    rotation: Math.PI / 2,
  },
} satisfies Record<string, RoomPortraitSlot>
