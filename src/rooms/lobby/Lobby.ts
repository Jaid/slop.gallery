import type {GroundSurface} from '../base/Room.ts'
import type {Vec3} from 'math'

import {RelationalGeofence} from 'geofency'

import {antechamberRiser} from '#src/lib/gallery/antechamber.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import lobbyVault, {shoulder} from '#src/lib/gallery/lobbyVault.ts'

import Room from '../base/Room.ts'
import floorBox from '../lib/floorBox.ts'
import ambienceEmitters from './ambienceEmitters.ts'
import cameras from './cameras.ts'
import fences from './fences.ts'
import lamps from './lamps.ts'
import map from './map.svg?raw'
import slots from './slots.ts'
import spawns from './spawns.ts'
import upperMap from './upperMap.svg?raw'
import walls from './walls.ts'

const size = [lobby.width, lobby.southZ - lobby.northZ] as const
/** the middle of the glazed floor over the Oculus, relative to the room’s middle */
const opening = [lobby.opening.center[0], lobby.opening.center[1] - (lobby.northZ + lobby.southZ) / 2] as const

export default class Lobby extends Room {
  override readonly air = [
    // Up to the crown of the vault.
    floorBox(size, 0, lobbyVault.springY + lobbyVault.outerRadius),
    // The balcony’s walks where they push out over the rooms beside the Lobby, from the deck’s soffit up to the shoulders roofing them.
    ...[-1, 1].map(side => floorBox([lobbyBalcony.outerX - lobby.width / 2, size[1]], lobbyBalcony.soffitY, shoulder.y - lobbyBalcony.soffitY, [side * (lobbyBalcony.outerX + lobby.width / 2) / 2, 0])),
  ]
  override readonly description = 'Nothing here is quite as it seems.'
  // Its three parts, see fences.ts, which take in everything over its floor plan from the slab up, the vault and the glazed floor over the Oculus included, and the balcony’s walks beyond it.
  override readonly fence = new RelationalGeofence(['lobby-north', 'lobby-middle', 'lobby-south'])
  override readonly height = shoulder.y
  override readonly id = 'lobby'
  override readonly size = size
  override readonly spawn = spawns['']

  constructor() {
    super({
      title: 'Lobby',
      mood: 'lobby',
      frame: ['barbizon', 'harvest', 'smalti'],
      portraitArea: 30_000,
      cameras,
      fences,
      spawns,
      ambience: ambienceEmitters,
      lamps,
      skybox: 'sky',
      slots,
      walls,
      map,
      // The balcony shows on the upper floor, from half a riser under its deck on.
      upperMap: {
        from: lobbyBalcony.floorY - antechamberRiser / 2,
        map: upperMap,
      },
    })
  }

  /** The glazed floor over the Oculus rings like glass. */
  override groundSurface([x, , z]: Vec3): GroundSurface {
    return Math.abs(x - opening[0]) <= lobby.opening.size[0] / 2 + 1e-6 && Math.abs(z - opening[1]) <= lobby.opening.size[1] / 2 + 1e-6 ? 'glass' : 'generic'
  }
}
