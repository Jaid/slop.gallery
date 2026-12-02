import type {FloorRectangle} from './floors.ts'
import type {Vec3} from './types.ts'

import {antechamberLanding, antechamberStairs, antechamberTread, solarStairRoofThickness} from './antechamber.ts'
import {floorThickness} from './floors.ts'
import lobby from './lobby.ts'
import {lobbyBalcony} from './lobbyBalcony.ts'
import StairFlight, {stairHeadroom, stairThickness} from './stairs/StairFlight.ts'

const {center: [landingX, landingZ], size: [width, depth], floorY: landingY} = antechamberLanding
const turnNorth = landingZ - depth / 2
const turnSouth = landingZ + depth / 2
const footX = landingX + width / 2
const count = antechamberStairs.count

/** Turn east on the Clawds landing and climb the other half of the rise. */
export const hallwayStairs = new StairFlight('upper', [footX + count * antechamberTread, lobbyBalcony.floorY, landingZ], [footX, landingY, landingZ], depth, count, 0, 0, 'hallway')

const {x: entryX} = lobbyBalcony.entrance
const west = entryX - width / 2
const east = entryX + width / 2
const headX = hallwayStairs.start[0]

export const hallway = {
  origin: [entryX, lobbyBalcony.floorY, (lobby.southZ + turnSouth) / 2] as const satisfies Vec3,
  height: stairHeadroom,
  roofThickness: solarStairRoofThickness,
  /** The upper floor forms an L around the Antechamber’s dome, running over (not through) the lunar hall. */
  deck: {
    north: lobby.southZ,
    south: turnSouth,
    west,
    east,
    elbow: turnNorth,
    stairHead: headX,
    outline: [[west, lobby.southZ], [east, lobby.southZ], [east, turnSouth], [headX, turnSouth], [headX, turnNorth], [west, turnNorth]] as const,
  },
  headDoor: {
    u: 0,
    width: 2.42,
    height: 2.92,
    rise: 0.32,
    profile: 'arch',
  } as const,
} as const

/** Two nonoverlapping strips of the level hall, for navigation, room air and the player’s geofence. */
export const hallwayFloorPlan = [
  {
    center: [entryX, (lobby.southZ + turnSouth) / 2],
    size: [width, turnSouth - lobby.southZ],
  },
  {
    center: [(headX + west) / 2, landingZ],
    size: [west - headX, depth],
  },
] as const satisfies ReadonlyArray<FloorRectangle>

const inside = ({center, size}: FloorRectangle, x: number, z: number) => Math.abs(x - center[0]) <= size[0] / 2 + 1e-6 && Math.abs(z - center[1]) <= size[1] / 2 + 1e-6

/** Walkable height at this plan point, with the two flats taking precedence at the joins with the treads. */
export function hallwayFloor(x: number, z: number) {
  if (hallwayFloorPlan.some(part => inside(part, x, z))) {
    return hallway.origin[1]
  }
  return inside(antechamberLanding, x, z) ? landingY : hallwayStairs.floorAt(x, z)
}

export function insideHallway([x, y, z]: Vec3) {
  const floor = hallwayFloor(x, z)
  return floor !== undefined && y >= floor - 1 && y <= floor + hallway.height + 0.2
}

/** How far the flight’s walls run below the grade, under both the treads and their back edges. */
export const hallwayStairWallDepth = stairThickness + hallwayStairs.rise
export const hallwaySlabs = {
  landing: stairThickness,
  deck: floorThickness,
} as const
