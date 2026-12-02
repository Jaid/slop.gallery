import type {Vec3} from '#src/lib/gallery/types.ts'
import type {GroundSurface, RoomSpawn} from '../base/Room.ts'

import {Geofence} from 'geofency'
import hsl from 'okhsl'

import {onFloorRectangle} from '#src/lib/gallery/floors.ts'
import {hallwayFloors, hallwayLights, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'

import Room from '../base/Room.ts'
import chunkBoxes from '../lib/chunkBoxes.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import map from './map.svg?raw'
import walls from './walls.ts'

const [ox, oy, oz] = hallwayOrigin
const air = [
  ...Object.values(hallwayFloors).map(({center: [x, z], size, floorY}) => floorBox(size, floorY - oy, hallwayStairs.headroom, [x - ox, z - oz])),
  ...chunkBoxes(hallwayStairs.chunks(0.3), hallwayOrigin),
]
/** The papered half-landing, second stair and upper passage to the Lobby’s picture gallery. */
export default class Hallway extends Room {
  override readonly air = air
  override readonly description = 'Follow the daisies up to the light.'
  override readonly fence = new Geofence(air.map(box => ({
    ...footprint([box]),
    floor: box.min.y - 0.2,
  })))
  override readonly id = 'hallway'
  override readonly spawn = {
    position: [0, 0.04, hallwayFloors.cross.center[1] - oz],
    yaw: 0,
    pitch: 0,
  } satisfies RoomSpawn

  constructor() {
    super({
      title: 'Hallway',
      mood: 'cell',
      frame: 'casing',
      lamps: Object.fromEntries(Object.entries(hallwayLights).map(([id, position]) => [id, {
        position,
        tint: hsl.integer(77, 87, 91),
        strength: 17,
        range: 9,
      }])),
      skybox: 'sky',
      map,
      walls,
    })
  }

  override groundSurface([x, , z]: Vec3): GroundSurface {
    return [hallwayFloors.cross, hallwayFloors.gallery].some(part => onFloorRectangle(part, x + ox, z + oz)) ? 'hollow' : 'stone'
  }
}
