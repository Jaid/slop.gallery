import type {FloorRectangle} from './floors.ts'
import type {Vec3} from 'math'

import {antechamberLanding, antechamberStairs} from './antechamber.ts'
import {corniceBands} from './architectureDimensions.ts'
import lobby from './lobby.ts'
import StairFlight from './stairs/StairFlight.ts'

const {width, count, length} = antechamberStairs
const [landingX, landingZ] = antechamberLanding.center
const footX = landingX + width / 2
/** The second flight turns east off the half landing and repeats the first flight’s pitch. */
export const upperFloorY = antechamberLanding.floorY * 2
export const hallwayFlight = new StairFlight('upper', [footX + length, upperFloorY, landingZ], [footX, antechamberLanding.floorY, landingZ], width, count, 0, 0, 'hallway')
/** The long arm runs north over the lunar hall, clear of the dome, to the balcony’s east walk. */
export const hallwayX = lobby.width / 2 - width / 2
export const hallwayOrigin: Vec3 = [hallwayX, upperFloorY, lobby.southZ]
export const hallwayDoor = {
  width: 1.8,
  height: 2.85,
  profile: 'arch',
} as const
const rect = (west: number, east: number, north: number, south: number): FloorRectangle => ({
  center: [(west + east) / 2, (north + south) / 2],
  size: [east - west, south - north],
})
const west = hallwayX - width / 2
const east = hallwayX + width / 2
const hallwayTurn = rect(hallwayFlight.start[0], west, landingZ - width / 2, landingZ + width / 2)
const hallwayWalk = rect(west, east, lobby.southZ, landingZ + width / 2)
/** The flat lid rests on the top band of the walnut cornice. It meets the higher raking roof at the head of the flight. */
const crown = corniceBands[1]
export const hallwaySoffit = hallwayFlight.headroom - 0.3 - crown.drop + crown.height / 2
export const hallwaySlabs = [hallwayTurn, hallwayWalk]
/** The walks down both flanks of the Lobby meet above the ground-floor Antechamber door, leaving the fountain and the rose window open. */
export const balconyWidth = 2.3
export const balconyEdge = lobby.width / 2 - balconyWidth
export const balconySlabs = [
  rect(-lobby.width / 2, -balconyEdge, lobby.northZ, lobby.southZ),
  rect(balconyEdge, lobby.width / 2, lobby.northZ, lobby.southZ),
  rect(-balconyEdge, balconyEdge, lobby.southZ - balconyWidth, lobby.southZ),
]
const onSlab = (slabs: ReadonlyArray<FloorRectangle>, x: number, z: number) => slabs.some(({center, size}) => Math.abs(x - center[0]) <= size[0] / 2 + 1e-6 && Math.abs(z - center[1]) <= size[1] / 2 + 1e-6)
export const lobbyBalconyFloor = (x: number, z: number) => (onSlab(balconySlabs, x, z) ? upperFloorY : undefined)
export const hallwayFloor = (x: number, z: number) => (onSlab(hallwaySlabs, x, z) ? upperFloorY : hallwayFlight.floorAt(x, z))
export const insideHallway = ([x, y, z]: Vec3) => {
  return onSlab(hallwaySlabs, x, z) ? y >= upperFloorY - 1 && y <= upperFloorY + hallwaySoffit + 0.2 : hallwayFlight.contains([x, y, z])
}
