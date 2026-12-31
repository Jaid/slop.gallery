import type {FloorRectangle} from '#src/lib/gallery/floors.ts'
import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'

import {antechamberStairs} from '#src/lib/gallery/antechamber.ts'
import {hallwayDoor, hallwayFlights, hallwayFloors, hallwayOrigin} from '#src/lib/gallery/hallway.ts'

/** a doorway in which the carpet meets stone: the middle of its floor, with the carpet south of it and the stone north of it */
export type Threshold = {
  middle: Vec3
  width: number
}
export type BroadloomPart = {
  flights: ReadonlyArray<StairFlight>
  floors: ReadonlyArray<FloorRectangle & {floorY: number}>
  thresholds: ReadonlyArray<Threshold>
}

const [x, y, z] = hallwayOrigin
/** What each room draws of the carpet, so all of it shows wherever its room does. The parts meet in the arch at the head of the solar flight. */
const parts = {
  hallway: {
    flights: hallwayFlights,
    floors: Object.values(hallwayFloors),
    // the arches onto the balcony at either end
    thresholds: [
      {
        middle: hallwayOrigin,
        width: hallwayDoor.width,
      },
      {
        middle: [-x, y, z],
        width: hallwayDoor.width,
      },
    ],
  },
  antechamber: {
    flights: [antechamberStairs],
    floors: [],
    // the doorway out into the solar hall, whose pavement lies level with the lowest tread
    thresholds: [
      {
        middle: antechamberStairs.end,
        width: antechamberStairs.width,
      },
    ],
  },
} satisfies Record<string, BroadloomPart>

export default parts
