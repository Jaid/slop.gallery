import type {RoomWall} from '../base/Room.ts'

import {hallwayDoor, hallwayEdges, hallwayFlights, hallwayFloors, hallwayOrigin, hallwayStairs, hallwayStairWallDepth} from '#src/lib/gallery/hallway.ts'
import solarFlightWalls from '#src/lib/gallery/stairs/solarFlightWalls.ts'

import {localWalls} from '../lib/walls.ts'

const [ox, floorY, oz] = hallwayOrigin
const {alcoveEast, alcoveSouth, alcoveWest, cornerNorth, crossingFoot, crossingSouth, crossingWest, east, eastFlightWest, eastFoot, eastInner, eastSouth, head, landingEast, north, south, turn, west, westFlightEast, westInner} = hallwayEdges
const landingY = hallwayFloors.landing.floorY
const cornerY = hallwayFloors.corner.floorY
/** A wall along its local x from one corner to the next; the inside is on the right when walking it on the map. */
const wall = (x: number, z: number, x2: number, z2: number, y = floorY, options?: Partial<RoomWall>): RoomWall => ({
  center: [(x + x2) / 2 - ox, y - floorY, (z + z2) / 2 - oz],
  rotation: Math.atan2(z - z2, x2 - x),
  width: Math.hypot(x2 - x, z2 - z),
  height: hallwayStairs.west.headroom - 0.3,
  cornice: false,
  ...options,
})
/** an arch at `x` in a wall along x from `from` to `to` */
const door = (x: number, from: number, to: number) => ({
  u: x - (from + to) / 2,
  ...hallwayDoor,
})

export default {
  // The lower passage behind the dome, open where both upper flights leave it and arched where the solar flight comes up.
  landing_north: wall(westFlightEast, turn, landingEast, turn, landingY, {holes: {stairs: door(hallwayStairs.solar.start[0], westFlightEast, landingEast)}}),
  landing_west: wall(west, south, west, turn, landingY),
  back_north: wall(landingEast, turn, eastFoot, turn, landingY),
  south: wall(eastFoot, south, west, south, landingY),
  // The platform in the corner at the east end of the passage, reaching north from it along the outer wall, open toward both halves of the east flight.
  corner_east: wall(east, cornerNorth, east, south, cornerY),
  corner_south: wall(east, south, eastFlightWest, south, cornerY),
  corner_west: wall(eastFlightWest, turn, eastFlightWest, crossingSouth, cornerY),
  // The crossing west from the platform behind the dome, up its flight to the landing at its head, which turns north into the room over the solar hall.
  crossing_north: wall(crossingFoot, cornerNorth, eastFlightWest, cornerNorth, cornerY),
  crossing_south_east: wall(eastFlightWest, crossingSouth, alcoveEast, crossingSouth, cornerY),
  crossing_south_west: wall(alcoveWest, crossingSouth, crossingFoot, crossingSouth, cornerY),
  // The alcove off the middle of the crossing’s level run.
  alcove_east: wall(alcoveEast, crossingSouth, alcoveEast, alcoveSouth, cornerY),
  alcove_south: wall(alcoveEast, alcoveSouth, alcoveWest, alcoveSouth, cornerY),
  alcove_west: wall(alcoveWest, alcoveSouth, alcoveWest, crossingSouth, cornerY),
  crossing_head_south: wall(westInner, crossingSouth, crossingWest, crossingSouth),
  crossing_head_west: wall(crossingWest, crossingSouth, crossingWest, head),
  // The flights, the solar one from the doorway of its hall.
  ...localWalls('hallway', hallwayOrigin, hallwayFlights.flatMap(flight => solarFlightWalls(flight, hallwayStairWallDepth(flight), flight === hallwayStairs.solar ? 'doorway' : undefined))),
  // The room over the lunar hall, which the east flight comes up into at its south-east corner, with the east arch in the middle of its north wall.
  east: wall(east, north, east, eastSouth),
  east_south: wall(eastFlightWest, eastSouth, eastInner, eastSouth),
  east_inner: wall(eastInner, eastSouth, eastInner, north),
  north_east: wall(eastInner, north, east, north, floorY, {holes: {lobby: door(ox, eastInner, east)}}),
  // The room over the solar hall, which the west flight comes up into at its south-west corner and the landing at the head of the crossing opens into at its south-east corner, with the west arch as far in from its inner wall as the east arch from the other room’s.
  west: wall(west, head, west, north),
  north_west: wall(west, north, westInner, north, floorY, {holes: {lobby: door(-ox, west, westInner)}}),
  west_inner: wall(westInner, north, westInner, cornerNorth),
  west_south: wall(crossingWest, head, westFlightEast, head),
} satisfies Record<string, RoomWall>
