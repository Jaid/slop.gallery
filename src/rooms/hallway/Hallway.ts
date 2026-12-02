import type {RoomCamera, RoomSpawn} from '../base/Room.ts'

import {Geofence} from 'geofency'
import hsl from 'okhsl'

import {stairHallHeight} from '#src/lib/gallery/antechamber.ts'
import {groundFenceY} from '#src/lib/gallery/floors.ts'
import {hallwayLanding, hallwayStairs, hallwayUpper} from '#src/lib/gallery/hallway.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import lobbyBalcony from '#src/lib/gallery/lobbyBalcony.ts'

import Room from '../base/Room.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import map from './map.svg?raw'
import walls from './walls.ts'

const [originX, originY, originZ] = roomOrigins.hallway
/** the landing’s floor and the flight’s foot, relative to the room’s origin */
const landingY = hallwayLanding.floorY - originY
const flightNorthZ = hallwayStairs.start[2] - originZ
const flightSouthZ = hallwayStairs.end[2] - originZ
const flightX = hallwayStairs.start[0] - originX
/** the lowest the fences of the flight and the landing reach down to: into the ground floor’s slab, like the rooms’ under them, as nothing but Moonfall lies under them */
const groundFence = groundFenceY - originY
/** the lowest the fence of the upper floor reaches down to: clear above the ceilings of the Antechamber’s solar hall under it */
const upperFence = (stairHallHeight + hallwayUpper.floorY) / 2 - originY
/** the lamps’ fixtures hang from the ceilings, a lamp under each */
export const hallwayLampDrop = 0.45

/**
 * The Hallway: the upper floor’s first hall, over the Antechamber’s solar hall, papered with smiling Clawds. The Antechamber’s flight climbs south out of the solar hall to its half-landing, from which its own flight climbs back north to its upper floor, whose doorway leads out through the Lobby’s south lunette onto the Lobby’s balcony.
 * Laid out around the middle of its upper floor, which the rooms of the upper floor will lead on from.
 */
export default class Hallway extends Room {
  override readonly air = [
    floorBox(hallwayUpper.size, 0, hallwayUpper.height),
    // The flight, from a riser under its lowest tread up to its roof over its head.
    floorBox([hallwayStairs.width, flightSouthZ - flightNorthZ], landingY - hallwayStairs.rise, hallwayUpper.height - landingY + hallwayStairs.rise, [flightX, (flightNorthZ + flightSouthZ) / 2]),
    floorBox(hallwayLanding.size, landingY, hallwayLanding.height, [hallwayLanding.center[0] - originX, hallwayLanding.center[1] - originZ]),
  ]
  override readonly description = 'Every flower here has its eye on you.'
  override readonly fence = new Geofence(this.air.map((box, index) => ({
    ...footprint([box]),
    floor: index === 0 ? upperFence : groundFence,
  })))
  override readonly id = 'hallway'
  override readonly spawn = {
    // At the head of its flight, looking north along the upper floor toward the doorway onto the balcony.
    position: [flightX + 0.3, 0.04, flightNorthZ - 1.2],
    yaw: -0.12,
    pitch: 0,
  } satisfies RoomSpawn

  constructor() {
    const door = lobbyBalcony.door.x - originX
    super({
      title: 'The Hallway',
      mood: 'hallway',
      frame: ['twig', 'burl'],
      cameras: {
        // From the head of its flight toward the doorway onto the balcony and the Lobby’s vault beyond.
        upper: {
          position: [flightX + 0.4, 1.62, flightNorthZ - 0.4],
          aim: {
            yaw: -0.18,
            pitch: 0.02,
          },
          fov: 75,
          ratio: 16 / 9,
        },
        // Down from the landing: the Antechamber’s flight back to the solar hall beside the Hallway’s own up to its upper floor.
        landing: {
          position: [hallwayLanding.center[0] - originX, landingY + 1.62, hallwayLanding.center[1] - originZ + 1],
          aim: {
            yaw: 0,
            pitch: -0.06,
          },
          fov: 85,
          ratio: 16 / 9,
        },
      } satisfies Record<string, RoomCamera>,
      spawns: {
        balcony: {
          // Just inside the doorway onto the balcony, looking out along it.
          position: [door, 0.04, -hallwayUpper.size[1] / 2 + 0.6],
          yaw: 0,
          pitch: 0,
        },
      },
      lamps: {
        upper: {
          position: [0, hallwayUpper.height - hallwayLampDrop - 0.1, 0],
          tint: hsl.integer(80, 64, 90),
          strength: 6,
          range: 8,
        },
        landing: {
          position: [hallwayLanding.center[0] - originX, landingY + hallwayLanding.height - hallwayLampDrop - 0.1, hallwayLanding.center[1] - originZ],
          tint: hsl.integer(80, 64, 90),
          strength: 6,
          range: 8,
        },
      },
      skybox: 'sky',
      walls,
      map,
    })
  }
}
