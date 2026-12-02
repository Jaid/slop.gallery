import type {RoomSpawn} from '../base/Room.ts'

import {Geofence} from 'geofency'

import {antechamberLanding} from '#src/lib/gallery/antechamber.ts'
import {hallway, hallwayFloorPlan, hallwaySlabs, hallwayStairs} from '#src/lib/gallery/hallway.ts'

import Room from '../base/Room.ts'
import chunkBoxes from '../lib/chunkBoxes.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import cameras from './cameras.ts'
import lamps from './lamps.ts'
import map from './map.svg?raw'
import walls from './walls.ts'

const [x, y, z] = hallway.origin
const landing = floorBox(antechamberLanding.size, antechamberLanding.floorY - y, antechamberLanding.height, [antechamberLanding.center[0] - x, antechamberLanding.center[1] - z])
const flight = chunkBoxes(hallwayStairs.chunks(0), hallway.origin)
const upper = hallwayFloorPlan.map(({center, size}) => floorBox(size, 0, hallway.height, [center[0] - x, center[1] - z]))

/** From the first landing above the solar hall to the level passage under the Lobby vault. */
export default class Hallway extends Room {
  override readonly air = [landing, ...flight, ...upper]
  override readonly description = 'A quiet turn above the Antechamber, with an open door to the gallery rail.'
  override readonly fence = new Geofence(this.air.map(box => ({
    ...footprint([box]),
    y: box.min.y - hallwaySlabs.deck,
    y2: box.max.y + hallway.roofThickness / 2,
  })))
  override readonly height = hallway.height
  override readonly id = 'hallway'
  override readonly spawn = {
    position: [0, 0.04, hallway.deck.elbow - z - 1.65],
    yaw: 0,
    pitch: 0,
  } satisfies RoomSpawn

  constructor() {
    super({
      title: 'Hallway',
      mood: 'antechamber',
      frame: 'whistler',
      cameras,
      lamps,
      map,
      skybox: 'sky',
      walls,
    })
  }
}
