import type {RoomWall} from '../base/Room.ts'
import type {PlanSide} from '../lib/walls.ts'

import roomOrigins from '#src/lib/gallery/layout.ts'
import {salonArch, salonArchZ} from '#src/lib/gallery/lobbyBalcony.ts'
import {lobbyWindowHole, salonWindow} from '#src/lib/gallery/lobbyWindows.ts'
import salon, {salonCeiling} from '#src/lib/gallery/salon.ts'
import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'

import {planWall} from '../lib/walls.ts'

const height = 5.5
const west = planWall(salon.size, 'west', height)
const upper = (side: PlanSide): RoomWall => {
  const {size, floorY, offsetX} = salonMezzanine
  const wall = planWall(size, side, salonCeiling.y - floorY - 0.3)
  return {
    ...wall,
    placardGap: 0.15,
    center: [wall.center[0] + offsetX, floorY, wall.center[2]],
  }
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
  upper_west: {
    ...upper('west'),
    holes: {
      lobby: {
        u: salon.center[1] - salonArchZ,
        ...salonArch,
      },
    },
  },
} satisfies Record<string, RoomWall>
