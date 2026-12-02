import type {PointLamp, RoomSpawn} from '../base/Room.ts'

import {Geofence} from 'geofency'
import hsl from 'okhsl'

import {hallwayFixtures, hallwayLandings, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'

import Room from '../base/Room.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import map from './map.svg?raw'
import walls from './walls.ts'

const [x0, y0, z0] = hallwayOrigin
const stairs = hallwayStairs.chunks(0).map(({min, max}) => floorBox([max[0] - min[0], max[2] - min[2]], min[1] - y0, max[1] - min[1], [(min[0] + max[0]) / 2 - x0, (min[2] + max[2]) / 2 - z0]))
const light = (x: number, y: number, z: number): PointLamp => ({
  position: [x - x0, y - y0, z - z0],
  tint: hsl.integer(77, 60, 92),
  strength: 16,
  range: 8,
})

/** The Clawds-papered stair and dogleg above the Solar hall. */
export default class Hallway extends Room {
  override readonly air = [...Object.values(hallwayLandings).map(({center: [x, z], size, floorY, height}) => floorBox(size, floorY - y0, height, [x - x0, z - z0])), ...stairs]
  override readonly description = 'A quiet climb past a thousand sleepy faces.'
  override readonly fence = new Geofence(this.air.map(box => ({
    ...footprint([box]),
    y: box.min.y - 0.15,
    y2: box.max.y + 0.12,
  })))
  override readonly id = 'hallway'
  override readonly spawn = {
    position: [0, 0.04, 1.7],
    yaw: 0,
    pitch: 0,
  } satisfies RoomSpawn

  constructor() {
    super({
      title: 'Hallway',
      mood: 'antechamber',
      lamps: Object.fromEntries(Object.entries(hallwayFixtures).map(([id, [x, y, z]]) => [id, light(x, y - 0.35, z)])),
      map,
      skybox: 'sky',
      walls,
    })
  }
}
