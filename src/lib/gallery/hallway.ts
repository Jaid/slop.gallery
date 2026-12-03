import type {FloorRectangle} from './floors.ts'
import type {Vec3} from './types.ts'

import {antechamberStairs, insideRectangle, upperFloorY} from './antechamber.ts'
import {floorThickness} from './floors.ts'
import lobby from './lobby.ts'
import StairFlight, {stairHeadroom} from './stairs/StairFlight.ts'

/** a level part of the Hallway: its floor plan, the height of its floor and how high its ceiling hangs over it */
export type HallwayFloor = FloorRectangle & {
  floorY: number
  height: number
}

const {width} = antechamberStairs
const [riseX, landingY, riseHeadZ] = antechamberStairs.start
const riseFootZ = antechamberStairs.end[2]
/** the middle of the Hallway’s own flight, a flight’s width west of the Antechamber’s, which it runs back beside */
const flightX = riseX - width

/**
 * The half-landing at the head of the Antechamber’s flight up out of the solar hall, where the Hallway begins: twice as wide as the flight, so the Hallway’s own flight turns back north beside it.
 * Its walls are papered with the Hallway’s Clawds, like the rest of it.
 */
export const hallwayLanding: HallwayFloor = {
  center: [riseX - width / 2, riseHeadZ + width / 2],
  size: [width * 2, width],
  floorY: landingY,
  height: stairHeadroom,
}
/** how thick the landing’s slab and ceiling are: its slab as deep as the flights’ blocks, its ceiling as their roofs, centered on the top of the walls like them */
export const hallwayLandingSlab = {
  floor: 0.6,
  ceiling: 0.18,
} as const
/**
 * The Hallway’s flight from the landing back north up to the upper floor, beside the Antechamber’s flight and as steep, its head level with the foot of that one, where the upper floor begins. Built, like every flight, down from its head to its foot.
 */
export const hallwayStairs = new StairFlight('up', [flightX, upperFloorY, riseFootZ], [flightX, landingY, riseHeadZ], width, antechamberStairs.count, 0, 0, 'hallway')
/**
 * The upper floor of the Hallway, over the Antechamber’s solar hall: from the head of its flight north to the Lobby’s south wall, through which a doorway leads out onto the Lobby’s balcony, and as wide as both flights.
 * It is the hall the upper floor will grow from, which only leads to the balcony yet.
 */
export const hallwayUpper: HallwayFloor = {
  center: [hallwayLanding.center[0], (lobby.southZ + riseFootZ) / 2],
  size: [hallwayLanding.size[0], riseFootZ - lobby.southZ],
  floorY: upperFloorY,
  height: stairHeadroom,
}
/** how thick the upper floor’s slab and its ceiling are: the slab like the ground floor’s, its underside clear of the ceilings below, the ceiling like the landing’s */
export const hallwayUpperSlab = {
  floor: floorThickness,
  ceiling: hallwayLandingSlab.ceiling,
} as const
/** the Hallway’s level floors, the landing first */
export const hallwayFloors = [hallwayLanding, hallwayUpper] as const

/** The floor height under the point in the Hallway: on its landing, its flight or its upper floor, or undefined elsewhere. */
export function hallwayFloor(x: number, z: number) {
  return hallwayFloors.find(part => insideRectangle(part, x, z))?.floorY ?? hallwayStairs.floorAt(x, z)
}

/** Whether the position lies in the Hallway, from a meter under its floors up to its ceilings, or on its flight from a meter under its blocks up to its roof. */
export function insideHallway([x, y, z]: Vec3) {
  const part = hallwayFloors.find(floor => insideRectangle(floor, x, z))
  if (part) {
    return y >= part.floorY - 1 && y <= part.floorY + part.height
  }
  return hallwayStairs.contains([x, y, z])
}
