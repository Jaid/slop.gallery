import type {RoomPortraitSlot} from '../base/Room.ts'

import corridor from '#src/lib/gallery/corridor.ts'
import corridorHall from '#src/lib/gallery/corridorHall.ts'
import {hangingOffset} from '#src/lib/placement/wallGeometry.ts'

const {bays, halfWidth, windowBay} = corridorHall
/** the walls along the hall: the east one toward the Lodge and the west one, by their ids in the room, which way they face and which side they stand on */
const sides = [
  {
    wallId: 'wall_3',
    side: 1,
    rotation: -Math.PI / 2,
  },
  {
    wallId: 'wall_8',
    side: -1,
    rotation: Math.PI / 2,
  },
] as const

/**
 * A slot in the middle of every plastered bay on either side of the hall, but where the Lodge’s window takes its bay, over the chair rail, landscape and square works by turns. They come last for default works, which hang elsewhere first, so they stay free for the player’s own works, or more of them with `?portraits`.
 */
export default Object.fromEntries(sides.flatMap(({wallId, side, rotation}) => bays.flatMap(([north, south], bay) => {
  if (side === 1 && bay === windowBay) {
    return []
  }
  const slot: RoomPortraitSlot = {
    wallId,
    ratio: bay % 2 ? '1:1' : '3:2',
    // The squares a size smaller, so their placards clear the chair rail under the same middle.
    area: bay % 2 ? 7500 : 15_000,
    position: [side * (halfWidth - hangingOffset), 1.85, (north + south) / 2 - corridor.center[1]],
    rotation,
    priority: -1,
  }
  return [[`${wallId}_bay_${bay}`, slot]]
}))) satisfies Record<string, RoomPortraitSlot>
