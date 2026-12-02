import type {RoomWall} from '../base/Room.ts'

import mainEntrance from '#src/lib/gallery/entrance.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {balconyPiers, lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import lobbyVault, {lobbyShoulder} from '#src/lib/gallery/lobbyVault.ts'
import {forgeWindow, lobbyWindowHole, salonWindow} from '#src/lib/gallery/lobbyWindows.ts'

const height = 5.5
const [, , originZ] = roomOrigins.lobby
/** A wall at the museum’s `z`, `x` relative to the room’s middle. */
const wall = (x: number, z: number, rotation: number, width: number, holes?: RoomWall['holes']): RoomWall => ({
  center: [x, 0, z - originZ],
  rotation,
  width,
  height,
  ...holes ? {holes} : {},
})
const doorway = (u: number) => ({
  u,
  width: lobby.sideDoorWidth,
  height: 3.8,
  profile: 'arch',
}) as const
const extensionZ = (lobby.northZ + lobby.previousNorthZ) / 2
const extensionWidth = lobby.previousNorthZ - lobby.northZ
const extensionEast = wall(lobby.width / 2, extensionZ, -Math.PI / 2, extensionWidth)
const extensionWest = wall(-lobby.width / 2, extensionZ, Math.PI / 2, extensionWidth)
const upperHeight = lobbyShoulder.innerY - lobbyVault.springY - 0.3
const upperSide = (side: -1 | 1): RoomWall => ({
  center: [side * lobby.width / 2, lobbyVault.springY, 0],
  rotation: -side * Math.PI / 2,
  width: lobby.southZ - lobby.northZ,
  height: upperHeight,
  trimStyle: 'none',
  portraitArea: lobbyBalcony.portraitArea,
  // The actual hanging faces are flat stone/plaster, not the vault or the trim between bays.
  reservations: balconyPiers.map(z => ({
    u: side * z,
    width: lobbyBalcony.pierWidth,
    height: upperHeight,
    profile: 'rectangle',
  })),
})
const {entrance, floorY} = lobbyBalcony
const doorBottom = floorY - lobbyVault.springY

export default {
  north: {
    ...wall(0, lobby.northZ, 0, lobby.width),
    reservations: [mainEntrance.reservation],
  },
  // The original side walls and doorways stay where they were; the extension only reaches on north, with the cast-glass windows into the Forge and the Salon, whose glass stands in the shared planes.
  extension_west: {
    ...extensionWest,
    holes: {
      forge_window: lobbyWindowHole(forgeWindow, extensionWest, roomOrigins.lobby),
    },
  },
  extension_east: {
    ...extensionEast,
    holes: {
      salon_window: lobbyWindowHole(salonWindow, extensionEast, roomOrigins.lobby),
    },
  },
  west: wall(-lobby.width / 2, 0, Math.PI / 2, 16, {
    vesper: doorway(-lobby.sideDoorZ),
  }),
  east: wall(lobby.width / 2, 0, -Math.PI / 2, 16, {
    banquet: doorway(lobby.sideDoorZ),
  }),
  south: wall(0, 8, Math.PI, 16, {
    antechamber: {
      u: 0,
      width: lobby.antechamberDoorWidth,
      height: 3.6,
      profile: 'rectangle',
    },
  }),
  upper_west: upperSide(-1),
  upper_east: upperSide(1),
  upper_south: {
    ...wall(0, lobby.southZ, Math.PI, lobby.width),
    center: [0, lobbyVault.springY, lobby.southZ - originZ],
    height: upperHeight,
    cornice: false,
    // Above the floor but cut right to its top, leaving no sill at the join between decks.
    holes: {hallway: {
      u: -entrance.x,
      width: entrance.width,
      bottom: doorBottom,
      height: doorBottom + entrance.height,
      rise: entrance.rise,
      profile: 'arch',
    }},
  },
} satisfies Record<string, RoomWall>
