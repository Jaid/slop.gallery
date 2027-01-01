import type {RoomWall} from '../base/Room.ts'

import mainEntrance from '#src/lib/gallery/entrance.ts'
import {hallwayDoor, hallwayOrigin} from '#src/lib/gallery/hallway.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {shoulder, vaultRibs} from '#src/lib/gallery/lobbyVault.ts'
import {forgeWindow, lobbyWindowHole, salonWindow} from '#src/lib/gallery/lobbyWindows.ts'
import {salonMezzanineDoor} from '#src/lib/gallery/salonMezzanine.ts'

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
const [doorX, deckY] = hallwayOrigin
const upper = (x: number, z: number, rotation: number, width: number): RoomWall => ({
  center: [x, deckY, z],
  rotation,
  width,
  height: shoulder.y - deckY - 0.3,
  baseboardHeight: lobbyBalcony.skirting,
  cornice: false,
})
/** The picture walls stand a meter out past the ground floor’s. The stone piers between the hanging bays stand on the axes of the vault ribs. Keep their strips clear of free-hung works too. */
const pictureWall = (side: number): RoomWall => ({
  ...upper(side * lobbyBalcony.outerX, 0, -side * Math.PI / 2, lobby.southZ - lobby.northZ),
  reservations: vaultRibs().filter(rib => !rib.wallArch).map(({z}) => ({
    u: side * z,
    width: 0.18,
    height: shoulder.y - deckY,
    profile: 'rectangle',
  })),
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
  south: wall(0, 8, Math.PI, 16, {
    antechamber: {
      u: 0,
      width: lobby.antechamberDoorWidth,
      height: 3.6,
      profile: 'rectangle',
    },
  }),
  upper_west: pictureWall(-1),
  // The doorway onto the Salon’s mezzanine takes the place of one of its picture bays.
  upper_east: {
    ...pictureWall(1),
    holes: {
      salon: {
        u: salonMezzanineDoor.z - originZ,
        ...salonMezzanineDoor.opening,
      },
    },
  },
  // An arch into the Hallway at either end of the south walk.
  upper_south: {
    ...upper(0, lobby.southZ - originZ, Math.PI, 2 * lobbyBalcony.outerX),
    holes: {
      hallway_east: {
        u: -doorX,
        ...hallwayDoor,
      },
      hallway_west: {
        u: doorX,
        ...hallwayDoor,
      },
    },
  },
} satisfies Record<string, RoomWall>
