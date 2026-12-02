import type {RoomWall} from '../base/Room.ts'

import {defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import {hallwayLandings, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'
import {lobbyBalcony, lobbyBalconyDoor} from '#src/lib/gallery/lobbyBalcony.ts'

import {localWalls} from '../lib/walls.ts'

const [x0, y0, z0] = hallwayOrigin
const {turn, elbow, approach} = hallwayLandings
const wall = (x: number, z: number, rotation: number, width: number, {floorY, height}: Pick<typeof turn, 'floorY' | 'height'>): RoomWall => ({
  center: [x - x0, floorY - y0, z - z0],
  rotation,
  width,
  height: height - 0.3,
  cornice: false,
  sticky: false,
})
const across = (x1: number, x2: number, z: number, south: boolean, landing: typeof turn) => wall((x1 + x2) / 2, z, south ? Math.PI : 0, x2 - x1, landing)
const along = (z1: number, z2: number, x: number, east: boolean, landing: typeof turn) => wall(x, (z1 + z2) / 2, east ? -Math.PI / 2 : Math.PI / 2, z2 - z1, landing)
const stairWalls = [-1, 1].map(side => {
  const face = hallwayStairs.wall(side)
  const depth = (hallwayStairs.start[1] + hallwayStairs.end[1]) / 2 - face.center[1]
  return {
    ...face,
    baseboardHeight: depth + defaultBaseboardHeight,
    cornice: false,
  }
})

export default {
  turn_west: along(turn.north, turn.south, turn.west, false, turn),
  turn_south: across(turn.west, turn.east, turn.south, true, turn),
  turn_east: along(turn.north, turn.south, turn.east, true, turn),
  ...localWalls('hallway', hallwayOrigin, stairWalls),
  elbow_west: along(elbow.north, elbow.south, elbow.west, false, elbow),
  elbow_north: across(elbow.west, approach.west, elbow.north, false, elbow),
  elbow_south: across(hallwayStairs.start[0] + hallwayStairs.width / 2, elbow.east, elbow.south, true, elbow),
  approach_west: along(approach.north, approach.south, approach.west, false, approach),
  approach_east: along(approach.north, elbow.south, approach.east, true, approach),
  // Close the step down in the ceiling where the raking roof meets the level passage.
  stair_header: {
    ...across(elbow.west, elbow.west + hallwayStairs.width, elbow.south, true, {
      ...elbow,
      floorY: elbow.floorY + elbow.height,
      height: hallwayStairs.headroom - elbow.height,
    }),
    trimStyle: 'none',
  },
  lobby: {
    ...across(approach.west, approach.east, approach.north, false, approach),
    trimStyle: 'none',
    holes: {balcony: {
      u: 0,
      ...lobbyBalconyDoor,
      height: lobbyBalcony.doorHeight,
    }},
  },
} satisfies Record<string, RoomWall>
