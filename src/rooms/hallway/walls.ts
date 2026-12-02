import type {HallwayFloor} from '#src/lib/gallery/hallway.ts'
import type {Wall} from '#src/lib/placement/wallGeometry.ts'
import type {RoomWall} from '../base/Room.ts'
import type {PlanSide} from '../lib/walls.ts'

import {defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import {hallwayLanding, hallwayStairs, hallwayUpper} from '#src/lib/gallery/hallway.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import lobbyBalcony from '#src/lib/gallery/lobbyBalcony.ts'

import {localWalls, planWall} from '../lib/walls.ts'

const origin = roomOrigins.hallway
/** The wall along a side of a level part of the Hallway, standing on its floor, without a cornice under its low ceiling, like the flights’ walls, `wall` saying what else there is to it, placed relative to the room’s origin. */
const partWall = ({center, size, floorY, height}: HallwayFloor, side: PlanSide, wall?: Partial<RoomWall>): RoomWall => {
  const {center: [x, , z], ...planned} = planWall(size, side, height - 0.3, {
    cornice: false,
    ...wall,
  })
  return {
    ...planned,
    center: [x + center[0] - origin[0], floorY - origin[1], z + center[1] - origin[2]],
  }
}
/** a wall round the landing, too cramped to hang anything on */
const landing = (side: PlanSide) => partWall(hallwayLanding, side, {sticky: false})
/** how far the walls along the Hallway’s flight reach under its grade: under the underside of every tread */
const flightDepth = (hallwayStairs.start[1] + hallwayStairs.end[1]) / 2 - hallwayStairs.wall(1).center[1]
/**
 * A wall along the Hallway’s flight, without a cornice under its raking roof. Its baseboard reaches up from its foot under the treads to as high over their nosings as the baseboards round the landing and the upper floor stand over their floors, so it runs up the flight like a stringer from one to the other.
 */
const flightWall = (side: number): Wall => ({
  ...hallwayStairs.wall(side, flightDepth),
  baseboardHeight: flightDepth + defaultBaseboardHeight,
  cornice: false,
})
const upperEastX = hallwayUpper.center[0] + hallwayUpper.size[0] / 2
const flightEastX = hallwayStairs.start[0] + hallwayStairs.width / 2
/** the south wall of the upper floor, only over the Antechamber’s flight: beside it, the Hallway’s own flight sets out down to the landing */
const south = partWall(hallwayUpper, 'south')
const north = partWall(hallwayUpper, 'north')

/**
 * The Hallway’s walls, all papered with its Clawds: round its upper floor, along its flight and round its landing, whose north side lies open to both flights.
 * The doorway in the north wall of the upper floor leads through the Lobby’s south lunette onto the balcony.
 */
export default {
  north: {
    ...north,
    holes: {
      balcony: {
        u: lobbyBalcony.door.x - origin[0] - north.center[0],
        width: lobbyBalcony.door.width,
        height: lobbyBalcony.door.height,
        profile: 'rectangle',
      },
    },
  },
  west: partWall(hallwayUpper, 'west'),
  east: partWall(hallwayUpper, 'east'),
  south: {
    ...south,
    center: [(flightEastX + upperEastX) / 2 - origin[0], south.center[1], south.center[2]],
    width: upperEastX - flightEastX,
  },
  ...localWalls('hallway', origin, [-1, 1].map(flightWall)),
  landing_west: landing('west'),
  landing_east: landing('east'),
  landing_south: landing('south'),
} satisfies Record<string, RoomWall>
