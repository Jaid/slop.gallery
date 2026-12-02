import type {RoomPortraitSlot} from '../base/Room.ts'

import {upperFloorY} from '#src/lib/gallery/hallway.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {vaultBays} from '#src/lib/gallery/lobbyVault.ts'
import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

/** A small work at standing eye level under each bay of glazing. */
const balconySlots = Object.fromEntries((['east', 'west'] as const).flatMap(side => vaultBays().map(([north, south], index) => {
  const sign = side === 'east' ? 1 : -1
  return [`balcony_${side}_${index}`, {
    wallId: `balcony_${side}`,
    area: index % 2 ? 6400 : 5400,
    ratio: index % 2 ? '1:1' : '2:3',
    position: [sign * (lobby.width / 2 - hangingOffset), upperFloorY + 1.65, (north + south) / 2],
    rotation: -sign * Math.PI / 2,
  } satisfies RoomPortraitSlot]
})))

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
  ...balconySlots,
} satisfies Record<string, RoomPortraitSlot>
