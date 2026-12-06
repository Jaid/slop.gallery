import type {Vec3} from '#src/lib/gallery/types.ts'
import type {GroundSurface, RoomSpawn} from '../base/Room.ts'

import {Geofence} from 'geofency'
import hsl from 'okhsl'

import {onFloorRectangle} from '#src/lib/gallery/floors.ts'
import {hallwayFlights, hallwayFloors, hallwayLights, hallwayOrigin, hallwayStairs, hallwayUpperFloors} from '#src/lib/gallery/hallway.ts'

import Room from '../base/Room.ts'
import chunkBoxes from '../lib/chunkBoxes.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import cameras from './cameras.ts'
import map from './map.svg?raw'
import upperMap from './upperMap.svg?raw'
import walls from './walls.ts'

const [ox, oy, oz] = hallwayOrigin
const {back, corner} = hallwayFloors
const air = [
  ...Object.values(hallwayFloors).map(({center: [x, z], size, floorY}) => floorBox(size, floorY - oy, hallwayFlights[0].headroom, [x - ox, z - oz])),
  ...hallwayFlights.flatMap(flight => chunkBoxes(flight.chunks(0.3), hallwayOrigin)),
]
/** The papered half-landing and the passage behind the dome, with a flight up from either end of it to a room over either hall, each opening onto an end of the Lobby’s picture gallery. */
export default class Hallway extends Room {
  override readonly air = air
  override readonly description = 'Follow the daisies up to the light.'
  override readonly fence = new Geofence(air.map(box => ({
    ...footprint([box]),
    floor: box.min.y - 0.2,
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
      frame: 'casing',
      cameras,
      lamps: Object.fromEntries(Object.entries(hallwayLights).map(([id, position]) => [id, {
        position,
        tint: hsl.integer(77, 87, 91),
        strength: 17,
        range: 9,
      }])),
      skybox: 'sky',
      map,
      // From the corner platform’s height on, halfway up from the lower passage to the balcony, the Hallway shows on the upper floor with the balcony: from half a riser under the platform on, so the west flight changes floors where it comes up level with it.
      upperMap: {
        from: corner.floorY - hallwayStairs.west.rise / 2 - oy,
        map: upperMap,
      },
      walls,
    })
  }

  override groundSurface([x, , z]: Vec3): GroundSurface {
    return hallwayUpperFloors.some(part => onFloorRectangle(part, x + ox, z + oz)) ? 'hollow' : 'stone'
  }
}
