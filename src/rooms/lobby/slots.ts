import type {RoomPortraitSlot} from '../base/Room.ts'

import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {vaultRibs} from '#src/lib/gallery/lobbyVault.ts'
import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

const studies = (['west', 'east'] as const).flatMap(side => {
  const sign = side === 'west' ? -1 : 1
  return vaultRibs().filter(({wallArch}) => !wallArch).map(({z}, index) => [`upper_${side}_${index}`, {
    wallId: `upper_${side}`,
    ratio: '1:1',
    area: 7500,
    // Leave the large galleries’ seed-selected hangs where they are.
    priority: -100,
    position: [sign * (lobby.width / 2 - hangingOffset), lobbyBalcony.floorY + 1.34, z],
    rotation: -sign * Math.PI / 2,
  } satisfies RoomPortraitSlot] as const)
})

export default {
  ...Object.fromEntries(studies),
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
