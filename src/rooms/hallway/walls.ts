import type {RoomWall} from '../base/Room.ts'

import {defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import {hallwayDoor, hallwayFlight, hallwayOrigin, hallwayX} from '#src/lib/gallery/hallway.ts'

import {localWalls} from '../lib/walls.ts'

const {start: [headX, , turnZ], width, headroom} = hallwayFlight
const west = hallwayX - width / 2
const east = hallwayX + width / 2
const north = hallwayOrigin[2]
const south = turnZ + width / 2
/** Walls round the L as one outline, leaving both turns free of jambs or crossing trim. */
const wall = (x: number, z: number, rotation: number, length: number): RoomWall => ({
  center: [x - hallwayX, 0, z - north],
  rotation,
  width: length,
  height: headroom - 0.3,
})
export default {
  ...localWalls('hallway', hallwayOrigin, [-1, 1].map(side => {
    const rake = hallwayFlight.wall(side)
    return {
      ...rake,
      baseboardHeight: rake.height + 0.3 - headroom + defaultBaseboardHeight,
      cornice: false,
    }
  })),
  north: {
    ...wall(hallwayX, north, 0, width),
    holes: {balcony: {
      u: 0,
      ...hallwayDoor,
    }},
  },
  east: wall(east, (north + south) / 2, -Math.PI / 2, south - north),
  south: wall((headX + east) / 2, south, Math.PI, east - headX),
  west: wall(west, (north + south - width) / 2, Math.PI / 2, south - width - north),
  turn_north: wall((headX + west) / 2, south - width, 0, west - headX),
} satisfies Record<string, RoomWall>
