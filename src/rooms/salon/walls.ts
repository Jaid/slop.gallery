import type {RoomWall} from '../base/Room.ts'
import type {PlanSide} from '../lib/walls.ts'

import roomOrigins from '#src/lib/gallery/layout.ts'
import {lobbyWindowHole, salonWindow} from '#src/lib/gallery/lobbyWindows.ts'
import salon from '#src/lib/gallery/salon.ts'
import {salonMezzanine, salonMezzanineDoor} from '#src/lib/gallery/salonMezzanine.ts'

import {planWall} from '../lib/walls.ts'

const height = 5.5
const west = planWall(salon.size, 'west', height)
/** a wall of the upper story, standing on its deck */
const upper = (side: PlanSide, holes?: RoomWall['holes']) => {
  const wall = planWall(salonMezzanine.size, side, salonMezzanine.wallHeight, holes ? {holes} : {})
  const [x, , z] = wall.center
  return {
    ...wall,
    center: [x, salonMezzanine.floorY, z],
  } satisfies RoomWall
}

export default {
  north: planWall(salon.size, 'north', height),
  east: planWall(salon.size, 'east', height),
  south: planWall(salon.size, 'south', height, {
    holes: {
      banquet: salon.doorway,
    },
  }),
  // The cast-glass window into the Lobby, whose glass stands in the shared plane.
  west: {
    ...west,
    holes: {
      lobby_window: lobbyWindowHole(salonWindow, west, roomOrigins.salon),
    },
  },
  upper_north: upper('north'),
  upper_east: upper('east'),
  upper_south: upper('south'),
  // Back to back with the Lobby’s picture wall, a meter further in than the ground floor’s west wall.
  upper_west: upper('west', {
    lobby: {
      u: roomOrigins.salon[2] - salonMezzanineDoor.z,
      ...salonMezzanineDoor.opening,
    },
  }),
} satisfies Record<string, RoomWall>
