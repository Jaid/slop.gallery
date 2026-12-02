import type {RoomWall} from '../base/Room.ts'

import {hallwayDoor, hallwayEdges, hallwayFloors, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'
import solarFlightWalls from '#src/lib/gallery/stairs/solarFlightWalls.ts'
import {stairThickness} from '#src/lib/gallery/stairs/StairFlight.ts'

import {localWalls} from '../lib/walls.ts'

const [ox, floorY, oz] = hallwayOrigin
const {east, elbow, headX, landingEast, north, south, turn, west} = hallwayEdges
const landingY = hallwayFloors.landing.floorY
/** A wall along its local x from one corner to the next; the inside is on the right when walking it on the map. */
const wall = (x: number, z: number, x2: number, z2: number, y = floorY, options?: Partial<RoomWall>): RoomWall => ({
  center: [(x + x2) / 2 - ox, y - floorY, (z + z2) / 2 - oz],
  rotation: Math.atan2(z - z2, x2 - x),
  width: Math.hypot(x2 - x, z2 - z),
  height: hallwayStairs.headroom - 0.3,
  cornice: false,
  ...options,
})

export default {
  landing_north: wall(west, turn, landingEast, turn, landingY, {holes: {antechamber: {
    u: 0,
    ...hallwayDoor,
  }}}),
  landing_west: wall(west, south, west, turn, landingY),
  landing_south: wall(landingEast, south, west, south, landingY),
  ...localWalls('hallway', hallwayOrigin, solarFlightWalls(hallwayStairs, stairThickness + hallwayStairs.rise)),
  cross_north: wall(headX, turn, elbow, turn),
  cross_south: wall(east, south, headX, south),
  west: wall(elbow, turn, elbow, north),
  east: wall(east, north, east, south),
  north: wall(elbow, north, east, north, floorY, {holes: {lobby: {
    u: 0,
    ...hallwayDoor,
  }}}),
} satisfies Record<string, RoomWall>
