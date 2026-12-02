import type {FloorRectangle} from './floors.ts'

import {antechamberStairs} from './antechamber.ts'
import {wallFace} from './architectureDimensions.ts'
import {floorThickness} from './floors.ts'
import lobby from './lobby.ts'

const outer = lobby.width / 2
const width = antechamberStairs.width
const inner = outer - width
const northReturn = lobby.northZ + width

/** The upper Lobby: two narrow walks joined above the closed entrance, leaving the middle of the vault open. */
export const lobbyBalcony = {
  floorY: 2 * antechamberStairs.start[1],
  thickness: floorThickness,
  inner,
  northReturn,
  entryX: -(inner + outer) / 2,
  doorWidth: width - 0.36,
  doorHeight: 2.55,
  railHeight: 1.12,
} as const

const deck = (x1: number, x2: number, z1: number, z2: number): FloorRectangle => ({
  center: [(x1 + x2) / 2, (z1 + z2) / 2],
  size: [x2 - x1, z2 - z1],
})

export const lobbyBalconyDeck = [deck(-outer, outer, lobby.northZ, northReturn), ...[-1, 1].map(side => deck(side * (outer + inner) / 2 - width / 2, side * (outer + inner) / 2 + width / 2, northReturn, lobby.southZ))]

/** Guard centerline around the open well, in world x and z. Its ends run into the south wall. */
export const lobbyBalconyGuard = [
  [-inner - 0.075, lobby.southZ - wallFace],
  [-inner - 0.075, northReturn - 0.075],
  [inner + 0.075, northReturn - 0.075],
  [inner + 0.075, lobby.southZ - wallFace],
] as const

/** Both halves of the threshold use the same opening dimensions. */
export const lobbyBalconyDoor = {
  width: lobbyBalcony.doorWidth,
  profile: 'rectangle',
} as const

export function lobbyBalconyFloor(x: number, z: number) {
  if (lobbyBalconyDeck.some(({center, size}) => Math.abs(x - center[0]) <= size[0] / 2 + 1e-6 && Math.abs(z - center[1]) <= size[1] / 2 + 1e-6)) {
    return lobbyBalcony.floorY
  }
}
