import type {Vec3} from './types.ts'

import {antechamberStairs, solarStairRoofThickness} from './antechamber.ts'
import lobby from './lobby.ts'
import {lobbyBalcony} from './lobbyBalcony.ts'
import StairFlight, {stairThickness} from './stairs/StairFlight.ts'

const lower = antechamberStairs
const [lowerX, turnY, turnZ] = lower.start
const {width} = lower
const {floorY: upperY, entryX, doorHeight} = lobbyBalcony
const upperX = lowerX - width
const topZ = lower.end[2]
const elbowZ = topZ - width

/** The second flight returns north, alongside the first one and clear of the Solar hall below. */
export const hallwayStairs = new StairFlight('return', [upperX, upperY, topZ], [upperX, turnY, turnZ], width, lower.count, 0, 0, 'hallway')

export const hallwayOrigin = [entryX, upperY, lobby.southZ] satisfies Vec3
const upperHeight = doorHeight + solarStairRoofThickness / 2 + 0.04
const rectangularLanding = (west: number, east: number, north: number, south: number, floorY: number, height: number) => ({
  west,
  east,
  north,
  south,
  floorY,
  height,
  center: [(west + east) / 2, (north + south) / 2] as const,
  size: [east - west, south - north] as const,
})

export const hallwayLandings = {
  turn: rectangularLanding(upperX - width / 2, lowerX + width / 2, turnZ, turnZ + width, turnY, lower.headroom),
  elbow: rectangularLanding(upperX - width / 2, entryX + width / 2, elbowZ, topZ, upperY, upperHeight),
  approach: rectangularLanding(entryX - width / 2, entryX + width / 2, lobby.southZ, elbowZ, upperY, upperHeight),
}

/** Between the first and second flights, or across the Solar roof to the Lobby. */
export const hallwaySlabs = Object.values(hallwayLandings).flatMap(({center: [x, z], size: [w, d], floorY: y, height}) => [
  {
    position: [x, y - stairThickness / 2, z],
    size: [w, stairThickness, d],
    ceiling: false,
  },
  {
    position: [x, y + height, z],
    size: [w, solarStairRoofThickness, d],
    ceiling: true,
  },
] satisfies Array<{
  ceiling: boolean
  position: Vec3
  size: Vec3
}>)

const landingAt = (x: number, z: number) => Object.values(hallwayLandings).find(({west, east, north, south}) => x >= west - 1e-6 && x <= east + 1e-6 && z >= north - 1e-6 && z <= south + 1e-6)

export function hallwayFloor(x: number, z: number) {
  return landingAt(x, z)?.floorY ?? hallwayStairs.floorAt(x, z)
}

export function insideHallway(position: Vec3) {
  const [x, y, z] = position
  const landing = landingAt(x, z)
  return hallwayStairs.contains(position) || Boolean(landing && y >= landing.floorY - 1 && y <= landing.floorY + landing.height + 0.2)
}

/** Ceiling-mounted opal lights along the route, in world meters. */
export const hallwayFixtures = {
  ...Object.fromEntries(Object.entries(hallwayLandings).map(([id, {center: [x, z], floorY, height}]) => [id, [x, floorY + height - solarStairRoofThickness / 2, z] satisfies Vec3])),
  stairs: hallwayStairs.beam(hallwayStairs.headroom - solarStairRoofThickness / 2, 0.05, 0.3).position,
}
