import type {FloorRectangle} from './floors.ts'
import type {Vec3} from './types.ts'

import {antechamberSize, antechamberTread, antechamberStairs as lower, upperStoryRiserCount} from './antechamber.ts'
import {wallFace} from './architectureDimensions.ts'
import {floorRectangle, floorThickness, onFloorRectangle} from './floors.ts'
import lobby from './lobby.ts'
import {lobbyBalcony} from './lobbyBalcony.ts'
import sienna from './sienna.ts'
import StairFlight, {stairThickness} from './stairs/StairFlight.ts'

/** the solar flight’s axis, the height of the landing it climbs to, and the landing’s north edge at its head */
const [solarX, landingY, turnZ] = lower.start
const {rise, width} = lower
/** The outer wall of the room over the lunar hall continues the Lobby’s east picture wall. */
const east = lobbyBalcony.outerX
/** The inner walls of both rooms over the halls stand back to back with the dome’s side walls, low enough beside it that the sun still slips past them into the lowest of its windows. */
const inner = antechamberSize[0] / 2 + 2 * wallFace
/** the axis of the east flight’s upper half, along the outer wall, over the east end of the lower passage */
const eastFlightX = east - width / 2
/** the west side of the east flight’s upper half, and of the corner platform at the east end of the lower passage */
const eastFlightWest = east - width
/** The Hallway’s origin is its east threshold into the Lobby, the arch in the middle of the north wall of the room over the lunar hall, looking north into it. */
export const hallwayOrigin: Vec3 = [(inner + east) / 2, lobbyBalcony.floorY, lobby.southZ]
const [doorX, floorY, north] = hallwayOrigin
/** A segmental arch at each end of the Hallway, high enough to walk through beside either jamb. */
export const hallwayDoor = {
  width: 1.94,
  height: 2.84,
  rise: 0.48,
  profile: 'arch',
} as const
const landingEast = solarX + width / 2
/** The Hallway’s west wall backs onto the Sienna’s east wall, on the line they share, from the landing up the west flight and along the room over the solar hall. */
const west = sienna.center[0] + sienna.size[0] / 2
/** the east side of the west flight, which leaves a cavity between its wall and the solar flight’s */
const westFlightEast = west + width
const westFlightX = west + width / 2
const southZ = turnZ + width
/** the middle of the lower passage, which the east flight’s lower half climbs along */
const passageZ = (turnZ + southZ) / 2
/** Where the west flight comes up level with the balcony, in line with the south walls of the halls, which the upper story crosses on to the arches. */
const headZ = lower.end[2]
/** how many risers the upper flights climb from the landing to the balcony: the rest of the way up, a riser more than the solar flight’s */
const upperCount = upperStoryRiserCount - lower.count
/** how many risers either half of the east flight climbs */
const halfCount = upperCount / 2
/** where the east flight’s lower half leaves the lower passage */
const eastFootX = eastFlightWest - halfCount * antechamberTread
/** how high the corner platform between both halves of the east flight lies */
const cornerY = landingY + halfCount * rise
/** where the east flight’s upper half comes up level with the balcony, south of the room over the lunar hall, which a short run at that height leads on to */
const eastHeadZ = turnZ - halfCount * antechamberTread
/**
 * The upper flights, as steep as the solar flight. The west flight climbs north from the west end of the landing, back past the solar flight, into the room over the solar hall. The east flight climbs in two halves: east along the lower passage to a square platform at its east end, and from there north along the outer wall, on to the room over the lunar hall.
 * The halls fill the ground story right behind the Lobby’s south wall, too high for a flight to pass over, so the upper story crosses them level and the flights climb behind them.
 */
export const hallwayStairs = {
  eastLower: new StairFlight('east_lower', [eastFlightWest, cornerY, passageZ], [eastFootX, landingY, passageZ], width, halfCount, 0, 0, 'hallway'),
  eastUpper: new StairFlight('east_upper', [eastFlightX, floorY, eastHeadZ], [eastFlightX, cornerY, turnZ], width, halfCount, 0, 0, 'hallway'),
  west: new StairFlight('west', [westFlightX, floorY, headZ], [westFlightX, landingY, turnZ], width, upperCount, 0, 0, 'hallway'),
}
export const hallwayFlights = Object.values(hallwayStairs)
/** The level parts, with disjoint interiors: on the landing’s story the landing and the lower passage behind the dome, the corner platform between both halves of the east flight, and on the balcony’s a room over either hall, which a flight comes up into at its south-west corner or a run from the head of the east flight leads into at its south-east corner, and an arch opens out of. */
export const hallwayFloors = {
  landing: {
    ...floorRectangle(west, turnZ, landingEast, southZ),
    floorY: landingY,
    thickness: stairThickness,
  },
  back: {
    ...floorRectangle(landingEast, turnZ, eastFootX, southZ),
    floorY: landingY,
    thickness: stairThickness,
  },
  corner: {
    ...floorRectangle(eastFlightWest, turnZ, east, southZ),
    floorY: cornerY,
    thickness: stairThickness,
  },
  eastHead: {
    ...floorRectangle(eastFlightWest, headZ, east, eastHeadZ),
    floorY,
    thickness: floorThickness,
  },
  east: {
    ...floorRectangle(inner, north, east, headZ),
    floorY,
    thickness: floorThickness,
  },
  west: {
    ...floorRectangle(west, north, -inner, headZ),
    floorY,
    thickness: floorThickness,
  },
} satisfies Record<string, FloorRectangle & {
  floorY: number
  thickness: number
}>
/** The level parts on the Lobby balcony’s story, which ring hollow underfoot. */
export const hallwayUpperFloors = [hallwayFloors.eastHead, hallwayFloors.east, hallwayFloors.west]
/** All the wall corners in plan, in museum meters. */
export const hallwayEdges = {
  west,
  westFlightEast,
  landingEast,
  /** the inner walls of the rooms over the halls, behind the dome’s side walls */
  westInner: -inner,
  eastInner: inner,
  /** the foot of the east flight’s lower half, where it leaves the lower passage */
  eastFoot: eastFootX,
  /** the west side of the corner platform and of the east flight’s upper half, and of the run from its head into the room over the lunar hall */
  eastFlightWest,
  east,
  north,
  head: headZ,
  /** where the east flight’s upper half comes up level with the balcony */
  eastHead: eastHeadZ,
  turn: turnZ,
  south: southZ,
}
const lampY = lower.headroom - 0.38
const lowerLampY = landingY - floorY + lampY
/** The opal ceiling lights, relative to the room’s origin: two along the lower passage, at the head of the solar flight and in the middle of the passage on to the east flight, one over the corner platform and one in the middle of either room over a hall. */
export const hallwayLights = {
  landing: [solarX - doorX, lowerLampY, passageZ - north],
  back: [(landingEast + eastFootX) / 2 - doorX, lowerLampY, passageZ - north],
  elbow: [eastFlightX - doorX, cornerY - floorY + lampY, passageZ - north],
  east: [(inner + east) / 2 - doorX, lampY, (headZ - north) / 2],
  west: [(west - inner) / 2 - doorX, lampY, (headZ - north) / 2],
} satisfies Record<string, Vec3>

const levels = Object.values(hallwayFloors)

export function hallwayFloor(x: number, z: number) {
  return levels.find(rect => onFloorRectangle(rect, x, z))?.floorY ?? hallwayFlights.map(flight => flight.floorAt(x, z)).find(floor => floor !== undefined)
}

export function insideHallway([x, y, z]: Vec3) {
  const floor = hallwayFloor(x, z)
  return floor !== undefined && y >= floor - 1 && y <= floor + lower.headroom + 0.2
}
