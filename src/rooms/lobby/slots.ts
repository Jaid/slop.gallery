import type {RoomPortraitSlot} from '../base/Room.ts'

import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

import {atticPortraitArea} from './walls.ts'

/** how high the small works along the attics hang: as high as the west one, which rises from the balcony, leaves room for them and their placards below */
const atticY = 7.8
/** where along the room the attics’ works hang, one in the middle of every bay of the vault’s ribs */
const atticBays = Array.from({length: 10}, (_, i) => (i - 4.5) * 4)
/**
 * Small square works along both attics under the vault’s glazing, one in every bay. Default works fill them only once every other square slot is taken, so they wait for works of the players’ own.
 */
const atticSlots = Object.fromEntries((['west', 'east'] as const).flatMap(side => atticBays.map((z, i): [string, RoomPortraitSlot] => {
  const sign = side === 'west' ? -1 : 1
  return [`attic_${side}_${i}`, {
    wallId: `attic_${side}`,
    ratio: '1:1',
    area: atticPortraitArea,
    priority: -1,
    position: [sign * (8 - hangingOffset), atticY, z],
    rotation: -sign * Math.PI / 2,
  }]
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
  ...atticSlots,
} satisfies Record<string, RoomPortraitSlot>
