import type {GroundSurface, RoomSpawn} from '../base/Room.ts'

import {Geofence} from 'geofency'
import hsl from 'okhsl'

import {groundFenceY} from '#src/lib/gallery/floors.ts'
import {hallwayFlights, hallwayFloors, hallwayLights, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'

import Room from '../base/Room.ts'
import chunkBoxes from '../lib/chunkBoxes.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import cameras from './cameras.ts'
import lowerMap from './lowerMap.svg?raw'
import map from './map.svg?raw'
import slots from './slots.ts'
import walls from './walls.ts'

const [ox, oy, oz] = hallwayOrigin
const {back, landing} = hallwayFloors
/** The boxes round the flights’ air, none reaching under the ground, where the rooms below have theirs. */
const flightBoxes = chunkBoxes(hallwayFlights.flatMap(flight => flight.chunks(0.3)).map(({min: [x, y, z], max}) => ({
  min: [x, Math.max(y, 0), z],
  max,
})), hallwayOrigin)
const air = [
  ...Object.values(hallwayFloors).map(({center: [x, z], size, floorY}) => floorBox(size, floorY - oy, hallwayFlights[0].headroom, [x - ox, z - oz])),
  ...flightBoxes,
]
/** The papered flight up out of the Antechamber’s solar hall to a half-landing and the passage behind the dome, with a flight up from either end of it to a room over either hall, each opening onto an end of the Lobby’s picture gallery. */
export default class Hallway extends Room {
  override readonly air = air
  override readonly description = 'Follow the daisies up to the light.'
  override readonly fence = new Geofence(air.map(box => ({
    ...footprint([box]),
    // As far into the slab as the fences of the ground floor’s rooms, which the solar flight comes down to.
    floor: box.min.y + groundFenceY,
  })))
  override readonly id = 'hallway'
  // A step short of the foot of the east flight, looking up its lower half to the corner platform.
  override readonly spawn = {
    position: [hallwayStairs.eastLower.end[0] - 1 - ox, back.floorY - oy + 0.04, back.center[1] - oz],
    yaw: -Math.PI / 2,
    pitch: 0,
  } satisfies RoomSpawn

  constructor() {
    super({
      title: 'Hallway',
      mood: 'hallway',
      frame: ['travertine'],
      cameras,
      lamps: Object.fromEntries(Object.entries(hallwayLights).map(([id, position]) => [id, {
        position,
        tint: hsl.integer(77, 87, 91),
        strength: 17,
        range: 9,
      }])),
      skybox: 'sky',
      map,
      // The solar flight climbs from the base floor, under the landing at the head of the crossing, to the arch onto its landing.
      lowerMap: {
        to: (landing.floorY - oy) / 2,
        map: lowerMap,
      },
      slots,
      walls,
    })
  }

  /** The carpet covers its floors and its stairs alike. */
  override groundSurface(): GroundSurface {
    return 'fabric'
  }
}
