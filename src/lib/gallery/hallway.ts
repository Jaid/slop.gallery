import type {FloorRectangle} from './floors.ts'
import type {Vec3} from './types.ts'

import {antechamberStairs as lower} from './antechamber.ts'
import {floorRectangle, floorThickness, onFloorRectangle} from './floors.ts'
import lobby from './lobby.ts'
import StairFlight, {stairThickness} from './stairs/StairFlight.ts'

const [landingX, landingY, turnZ] = lower.start
const {width} = lower
const east = lobby.width / 2
/** The Hallway’s origin is its threshold into the Lobby, looking north from the long leg of the L. */
export const hallwayOrigin: Vec3 = [east - width / 2, landingY * 2, lobby.southZ]
const [doorX, floorY, north] = hallwayOrigin
/** A segmental arch at each end of the Hallway, high enough to walk through beside either jamb. */
export const hallwayDoor = {
  width: 1.94,
  height: 2.84,
  rise: 0.48,
  profile: 'arch',
} as const
const landingEast = landingX + width / 2
const returnZ = turnZ + width / 2
const headX = landingEast + lower.length
/** The matching second flight climbs east from the Clawds landing, clear of the dome, before the Hallway turns north over the lunar hall. */
export const hallwayStairs = new StairFlight('return', [headX, floorY, returnZ], [landingEast, landingY, returnZ], width, lower.count, 0, 0, 'hallway')
/** The level parts, with disjoint interiors. The cross passage includes the whole elbow. */
export const hallwayFloors = {
  landing: {
    ...floorRectangle(landingX - width / 2, turnZ, landingEast, turnZ + width),
    floorY: landingY,
    thickness: stairThickness,
  },
  cross: {
    ...floorRectangle(headX, turnZ, east, turnZ + width),
    floorY,
    thickness: floorThickness,
  },
  gallery: {
    ...floorRectangle(east - width, north, east, turnZ),
    floorY,
    thickness: floorThickness,
  },
} satisfies Record<string, FloorRectangle & {
  floorY: number
  thickness: number
}>
/** All the wall corners in plan, in museum meters. */
export const hallwayEdges = {
  west: landingX - width / 2,
  landingEast,
  headX,
  elbow: east - width,
  east,
  north,
  turn: turnZ,
  south: turnZ + width,
}
/** The opal ceiling lights, relative to the room’s origin. */
export const hallwayLights = {
  landing: [landingX - doorX, landingY - floorY + lower.headroom - 0.38, returnZ - north],
  elbow: [0, lower.headroom - 0.38, returnZ - north],
  gallery: [0, lower.headroom - 0.38, (turnZ - north) * 0.38],
} satisfies Record<string, Vec3>

const levels = Object.values(hallwayFloors)

export function hallwayFloor(x: number, z: number) {
  return levels.find(rect => onFloorRectangle(rect, x, z))?.floorY ?? hallwayStairs.floorAt(x, z)
}

export function insideHallway([x, y, z]: Vec3) {
  const floor = hallwayFloor(x, z)
  return floor !== undefined && y >= floor - 1 && y <= floor + lower.headroom + 0.2
}
