import type {GroundSurface, Lamp, RoomSpawn} from '../base/Room.ts'
import type {Vec3} from 'math'

import {Geofence} from 'geofency'
import hsl from 'okhsl'

import {hallwayFlight, hallwayOrigin, hallwaySlabs, hallwaySoffit} from '#src/lib/gallery/hallway.ts'

import Room from '../base/Room.ts'
import chunkBoxes from '../lib/chunkBoxes.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import map from './map.svg?raw'
import walls from './walls.ts'

const [originX, , originZ] = hallwayOrigin
const air = [...chunkBoxes(hallwayFlight.chunks(0.1), hallwayOrigin), ...hallwaySlabs.map(({center, size}) => floorBox(size, 0, hallwaySoffit, [center[0] - originX, center[1] - originZ]))]
const lamp = (x: number, z: number): Lamp => ({
  position: [x, hallwaySoffit - 0.19, z],
  strength: 15,
  range: 8,
  tint: hsl.integer(80, 68, 91),
})
export default class Hallway extends Room {
  override readonly air = air
  override readonly description = 'Follow the daisies to the light above the fountain.'
  override readonly fence = new Geofence(air.map(box => ({
    ...footprint([box]),
    y: box.min.y - 1,
    y2: box.max.y + 0.2,
  })))
  override readonly id = 'hallway'
  override readonly spawn = {
    position: [0, 0.04, 12],
    yaw: 0,
    pitch: 0,
  } satisfies RoomSpawn

  constructor() {
    super({
      title: 'Hallway',
      // The paper and parquet sound closer to the Cell’s varnished wood than to the dome below.
      mood: 'cell',
      skybox: 'sky',
      map,
      walls,
      lamps: {
        balcony: lamp(0, 3.2),
        walk: lamp(0, 10),
        turn: lamp(-2, hallwayFlight.start[2] - originZ),
      },
    })
  }

  override groundSurface([x]: Vec3): GroundSurface {
    return x + originX >= hallwayFlight.start[0] ? 'hollow' : 'stone'
  }
}
