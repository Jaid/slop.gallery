import type {RoomPortraitSlot} from '../base/Room.ts'

import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {vaultBays} from '#src/lib/gallery/lobbyVault.ts'
import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

/** A small work at standing eye level in each plaster field, the frame and its label both within the stone surround. */
const upperSlots = (side: -1 | 1) => {
  const wallId = side === 1 ? 'upper_east' : 'upper_west'
  const bays = vaultBays()
  return Object.fromEntries(bays.map(([north, south], index) => [`${wallId}_${index}`, {
    wallId,
    ratio: (['2:3', '1:1', '3:2'] as const)[index % 3],
    area: 7500,
    // One small work welcomes visitors onto the balcony without displacing the priority works downstairs.
    priority: side === 1 && index === bays.length - 2 ? 50 : 0,
    position: [side * (lobby.width / 2 - hangingOffset), lobbyBalcony.floorY + 1.61, (north + south) / 2],
    rotation: -side * Math.PI / 2,
  } satisfies RoomPortraitSlot]))
}

export default {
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
  ...upperSlots(-1),
  ...upperSlots(1),
} satisfies Record<string, RoomPortraitSlot>
