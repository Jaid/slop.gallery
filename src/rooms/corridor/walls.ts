import type {Wall, WallReservation} from '#src/lib/placement/wallGeometry.ts'

import {corridorWalls} from '#src/lib/gallery/corridor.ts'
import corridorHall, {corridorHallWallIds} from '#src/lib/gallery/corridorHall.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import {wallCoordinates} from '#src/lib/placement/wallGeometry.ts'

import {localWalls} from '../lib/walls.ts'

const {frameZs, northZ, southZ, plinth, centerX, floorY} = corridorHall
/** where along the wall a point of the hall’s z on it lies */
const along = (wall: Wall, z: number) => wallCoordinates(wall, [wall.center[0], floorY, z])
/** The stretch of the wall from `from` to `to` along it, from its foot to its top, which works keep clear of. */
const reserve = (wall: Wall, from: number, to: number): WallReservation => ({
  u: (from + to) / 2,
  width: Math.abs(to - from),
  height: wall.height,
  profile: 'rectangle',
})
/**
 * The long walls of the hall take works between its frames: every post with its plinth is kept clear, and so is the rest of either wall beyond the end frames, round the elbows.
 */
const hallWall = (wall: Wall): Wall => {
  const ends = [-wall.width / 2, wall.width / 2]
  const [first, last] = [along(wall, northZ), along(wall, southZ)].toSorted((a, b) => a - b)
  return {
    ...wall,
    sticky: true,
    reservations: [
      reserve(wall, ends[0], first),
      reserve(wall, last, ends[1]),
      ...frameZs.map(z => reserve(wall, along(wall, z - plinth.width / 2), along(wall, z + plinth.width / 2))),
    ],
  }
}
const hallWalls = new Set<string>(corridorHallWallIds)
if (!corridorWalls.filter(wall => hallWalls.has(wall.id)).every(wall => Math.abs(Math.abs(wall.center[0] - centerX) - corridorHall.halfWidth) < 1e-9)) {
  throw new Error('The Corridor’s hall walls have to stand along its sides.')
}

// The timber lining from the Lodge’s bay round to the long hall, the wainscoted and plastered walls down the hall with the cutout for the Lodge’s window in its east wall, and the walls along the stair flight up to the Sienna.
export default localWalls('corridor', roomOrigins.corridor, corridorWalls.map(wall => (hallWalls.has(wall.id) ? hallWall(wall) : wall)), {
  wall_3: ['lodge_window'],
})
