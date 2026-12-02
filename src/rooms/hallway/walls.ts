import type {RoomWall} from '../base/Room.ts'
import type {PlanSide} from '../lib/walls.ts'

import {antechamberLanding} from '#src/lib/gallery/antechamber.ts'
import {defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import {hallway, hallwayStairs, hallwayStairWallDepth} from '#src/lib/gallery/hallway.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'

import {localWalls, planWall} from '../lib/walls.ts'

const [originX, originY, originZ] = hallway.origin
const {north, south, west, east, elbow, stairHead} = hallway.deck
const ceiling = hallway.height - 0.3
const door = {holes: {stairs: hallway.headDoor}}
const {width, height, rise} = lobbyBalcony.entrance
const flat = (x: number, z: number, rotation: number, length: number, extras: Partial<RoomWall> = {}): RoomWall => ({
  center: [x - originX, 0, z - originZ],
  rotation,
  width: length,
  height: ceiling,
  trimStyle: 'plain',
  ...extras,
})
const landing = (side: PlanSide, opening?: typeof door): RoomWall => {
  const {center: [x, , z], ...wall} = planWall(antechamberLanding.size, side, ceiling, {
    cornice: false,
    trimStyle: 'plain',
    sticky: false,
    ...opening,
  })
  return {
    ...wall,
    center: [x + antechamberLanding.center[0] - originX, antechamberLanding.floorY - originY, z + antechamberLanding.center[1] - originZ],
  }
}

export default {
  landing_north: landing('north', door),
  landing_east: landing('east', door),
  landing_south: landing('south'),
  landing_west: landing('west'),
  ...localWalls('hallway', hallway.origin, [-1, 1].map(side => ({
    ...hallwayStairs.wall(side, hallwayStairWallDepth),
    baseboardHeight: hallwayStairWallDepth + defaultBaseboardHeight,
    cornice: false,
    trimStyle: 'plain',
  }))),
  stair_head: flat(stairHead, (elbow + south) / 2, Math.PI / 2, south - elbow, door),
  elbow: flat((stairHead + west) / 2, elbow, 0, west - stairHead),
  west: flat(west, (elbow + north) / 2, Math.PI / 2, elbow - north),
  east: flat(east, (south + north) / 2, -Math.PI / 2, south - north),
  south: flat((east + stairHead) / 2, south, Math.PI, east - stairHead),
  north: flat((west + east) / 2, north, 0, east - west, {
    holes: {lobby: {
      u: 0,
      width,
      height,
      rise,
      profile: 'arch',
    }},
  }),
} satisfies Record<string, RoomWall>
