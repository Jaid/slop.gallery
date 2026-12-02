import type {RoomWall} from '../base/Room.ts'

import mainEntrance from '#src/lib/gallery/entrance.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import lobbyBalcony from '#src/lib/gallery/lobbyBalcony.ts'
import lobbyVault, {vaultAttic} from '#src/lib/gallery/lobbyVault.ts'
import {forgeWindow, lobbyWindowHole, salonWindow} from '#src/lib/gallery/lobbyWindows.ts'

const height = 5.5
/** the frame area in cm² of the works on the attics, which the small slots there take too */
export const atticPortraitArea = 7500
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
/** An attic wall along the whole room over a side wall, from `bottom` up to the flat soffit under the vault’s glazing, 30 cm under which its cornice runs; low as it is, it takes small works. */
const attic = (side: -1 | 1, bottom: number): RoomWall => ({
  center: [side * lobby.width / 2, bottom, 0],
  rotation: -side * Math.PI / 2,
  width: lobby.southZ - lobby.northZ,
  height: vaultAttic.soffitY - bottom - 0.3,
  portraitArea: atticPortraitArea,
})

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
  // The attics over the side walls, below the vault’s glazing: the east one rising straight on from the wall below, the west one from the balcony along it.
  attic_west: attic(-1, lobbyBalcony.floorY),
  attic_east: attic(1, lobbyVault.springY),
  south: wall(0, 8, Math.PI, 16, {
    antechamber: {
      u: 0,
      width: lobby.antechamberDoorWidth,
      height: 3.6,
      profile: 'rectangle',
    },
  }),
} satisfies Record<string, RoomWall>
