import type {FloorRectangle} from './floors.ts'
import type {StairBlock} from './stairs/StairFlight.ts'
import type {Vec3} from './types.ts'

import {antechamberSize, antechamberTread, antechamberStairs as lower, stairHallCeilingThickness, stairHallHeight, stairHalls, upperStoryRiserCount} from './antechamber.ts'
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
/** the west side of the east flight’s upper half, and of the platform in the corner at the east end of the lower passage */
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
/** The room over the lunar hall is 5 m long, from the Lobby’s south wall to where the east flight comes up into it, over the hall. */
const eastSouthZ = north + 5
/** how many risers the upper flights climb from the landing to the balcony: the rest of the way up, a riser more than the solar flight’s */
const upperCount = upperStoryRiserCount - lower.count
/** how many risers either half of the east flight climbs */
const halfCount = upperCount / 2
/** where the east flight’s lower half leaves the lower passage */
const eastFootX = eastFlightWest - halfCount * antechamberTread
/** how high the corner platform between both halves of the east flight lies */
const cornerY = landingY + halfCount * rise
/** where the east flight’s upper half leaves the corner platform, which reaches north from the lower passage along the outer wall to its foot */
const cornerNorthZ = eastSouthZ + halfCount * antechamberTread
/** The crossing runs west at the corner platform’s height from its north end, right behind the dome’s south wall, to a flight up onto a landing reaching north into the room over the solar hall. */
const crossingNorthZ = cornerNorthZ
const crossingSouthZ = crossingNorthZ + width
const crossingZ = (crossingNorthZ + crossingSouthZ) / 2
/** where the crossing’s flight comes up onto the landing at its head, in line with the inner wall of the room over the solar hall */
const crossingHeadX = -inner
/** where the crossing’s flight leaves its level run */
const crossingFootX = crossingHeadX + halfCount * antechamberTread
/** the west side of the landing at the head of the crossing */
const crossingWest = crossingHeadX - width
/** the east side of the alcove off the south side of the crossing’s level run, 1.4 m east of the run’s middle, and how far west the alcove reaches from it */
const alcoveEast = (crossingFootX + eastFlightWest) / 2 + 1.4
const alcoveWidth = 4
const alcoveWest = alcoveEast - alcoveWidth
/** The alcove reaches 2.3 m south from the crossing, its back wall standing within the north walls of the lower passage and the east flight’s lower half, the back of its plaster still behind their faces. */
const alcoveSouthZ = crossingSouthZ + 2.3
/**
 * The upper flights, as steep as the solar flight. The west flight climbs north from the west end of the landing, back past the solar flight, into the room over the solar hall. The east flight climbs in two halves: east along the lower passage to a platform in the corner at its east end, which reaches on north along the outer wall, and from there on north into the room over the lunar hall.
 * The halls fill the ground story right behind the Lobby’s south wall, so a flight climbs over one only near the top, where it stays clear of the hall’s ceiling, see {@link hallwayStairBlocks}: the east flight’s upper half comes up over the south end of the lunar hall.
 * From the corner platform, the crossing’s flight climbs the other half again, west behind the dome, its head at a 90° corner of the crossing.
 */
export const hallwayStairs = {
  eastLower: new StairFlight('east_lower', [eastFlightWest, cornerY, passageZ], [eastFootX, landingY, passageZ], width, halfCount, 0, 0, 'hallway'),
  eastUpper: new StairFlight('east_upper', [eastFlightX, floorY, eastSouthZ], [eastFlightX, cornerY, cornerNorthZ], width, halfCount, 0, 0, 'hallway'),
  west: new StairFlight('west', [westFlightX, floorY, headZ], [westFlightX, landingY, turnZ], width, upperCount, 0, 0, 'hallway'),
  crossing: new StairFlight('crossing', [crossingHeadX, floorY, crossingZ], [crossingFootX, cornerY, crossingZ], width, halfCount, 0, 0, 'hallway'),
}
export const hallwayFlights = Object.values(hallwayStairs)
/** the top of the halls’ ceiling slabs */
const hallRoofY = stairHallHeight + stairHallCeilingThickness / 2
/** Whether a box in plan, around its middle, lies over either hall, more than touching it. */
const overHall = ([x, , z]: Vec3, [alongX, , alongZ]: Vec3) => Object.values(stairHalls).some(({center, size}) => Math.abs(x - center[0]) < (alongX + size[0]) / 2 - 1e-6 && Math.abs(z - center[1]) < (alongZ + size[1]) / 2 - 1e-6)
/** The flight’s blocks as they stand, none reaching down into the ceiling of a hall it climbs over. */
export function hallwayStairBlocks(flight: StairFlight): Array<StairBlock> {
  return flight.blocks.map(block => {
    const {position: [x, y, z], size, top} = block
    if (!overHall(block.position, size) || y - size[1] / 2 >= hallRoofY) {
      return block
    }
    return {
      ...block,
      position: [x, (hallRoofY + top) / 2, z],
      size: [size[0], top - hallRoofY, size[2]],
    }
  })
}
/** How far the walls along the flight reach under its grade: as far as along every other flight, but over a hall no farther than down to its ceiling, from the grade at the low end of the lowest block over it. */
export function hallwayStairWallDepth(flight: StairFlight) {
  const [hx, hz] = flight.heading
  const lows = flight.blocks.filter(block => overHall(block.position, block.size)).map(({position: [x, , z], size}) => {
    const along = (x - flight.start[0]) * hx + (z - flight.start[2]) * hz + (flight.axis === undefined ? size[0] : size[flight.axis]) / 2
    return flight.start[1] + flight.grade * along
  })
  return Math.min(stairThickness + flight.rise, ...lows.map(low => low - hallRoofY))
}
/** The level parts, with disjoint interiors: on the landing’s story the landing and the lower passage behind the dome, the corner platform between both halves of the east flight and the crossing west from it with an alcove off its south side, mostly west of its middle, and on the balcony’s a room over either hall, which a flight comes up into at its south-west or south-east corner and an arch opens out of, and the landing at the head of the crossing, which reaches north over the solar flight into the room over the solar hall. */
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
    ...floorRectangle(eastFlightWest, cornerNorthZ, east, southZ),
    floorY: cornerY,
    thickness: stairThickness,
  },
  crossing: {
    ...floorRectangle(crossingFootX, crossingNorthZ, eastFlightWest, crossingSouthZ),
    floorY: cornerY,
    thickness: stairThickness,
  },
  alcove: {
    ...floorRectangle(alcoveWest, crossingSouthZ, alcoveEast, alcoveSouthZ),
    floorY: cornerY,
    thickness: stairThickness,
  },
  crossingHead: {
    ...floorRectangle(crossingWest, headZ, crossingHeadX, crossingSouthZ),
    floorY,
    thickness: floorThickness,
  },
  east: {
    ...floorRectangle(inner, north, east, eastSouthZ),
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
export const hallwayUpperFloors = [hallwayFloors.crossingHead, hallwayFloors.east, hallwayFloors.west]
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
  /** the west side of the corner platform and of the east flight’s upper half */
  eastFlightWest,
  east,
  north,
  /** the south end of the room over the lunar hall, where the east flight comes up into it */
  eastSouth: eastSouthZ,
  head: headZ,
  /** the north end of the corner platform, where the east flight’s upper half leaves it, and the north side of the crossing */
  cornerNorth: cornerNorthZ,
  /** the south side of the crossing and of the landing at its head */
  crossingSouth: crossingSouthZ,
  /** where the crossing’s flight leaves its level run */
  crossingFoot: crossingFootX,
  /** the west side of the landing at the head of the crossing */
  crossingWest,
  /** the sides of the alcove off the crossing and its back */
  alcoveWest,
  alcoveEast,
  alcoveSouth: alcoveSouthZ,
  turn: turnZ,
  south: southZ,
}
const lampY = lower.headroom - 0.38
const lowerLampY = landingY - floorY + lampY
/** The opal ceiling lights, relative to the room’s origin: two along the lower passage, at the head of the solar flight and in the middle of the passage on to the east flight, one in the middle of the corner platform, one in the middle of either room over a hall, and one over each level part of the crossing. */
export const hallwayLights = {
  landing: [solarX - doorX, lowerLampY, passageZ - north],
  back: [(landingEast + eastFootX) / 2 - doorX, lowerLampY, passageZ - north],
  elbow: [eastFlightX - doorX, cornerY - floorY + lampY, (cornerNorthZ + southZ) / 2 - north],
  east: [(inner + east) / 2 - doorX, lampY, (eastSouthZ - north) / 2],
  west: [(west - inner) / 2 - doorX, lampY, (headZ - north) / 2],
  crossing: [(crossingFootX + eastFlightWest) / 2 - doorX, cornerY - floorY + lampY, crossingZ - north],
  crossing_head: [(crossingWest + crossingHeadX) / 2 - doorX, lampY, (headZ + crossingSouthZ) / 2 - north],
} satisfies Record<string, Vec3>

const levels = Object.values(hallwayFloors)

export function hallwayFloor(x: number, z: number) {
  return levels.find(rect => onFloorRectangle(rect, x, z))?.floorY ?? hallwayFlights.map(flight => flight.floorAt(x, z)).find(floor => floor !== undefined)
}

export function insideHallway([x, y, z]: Vec3) {
  const floor = hallwayFloor(x, z)
  return floor !== undefined && y >= floor - 1 && y <= floor + lower.headroom + 0.2
}
