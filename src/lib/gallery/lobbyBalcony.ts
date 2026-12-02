import {wallTop} from './architectureDimensions.ts'
import {floorRectangle, onFloorRectangle} from './floors.ts'
import {hallwayOrigin} from './hallway.ts'
import lobby from './lobby.ts'

const half = lobby.width / 2
const width = 2.55
/** The U-shaped picture gallery: north along the east wall from the Hallway, across the closed entrance under the rose and back along the west wall. */
export const lobbyBalcony = {
  floorY: hallwayOrigin[1],
  soffitY: wallTop,
  skirting: 0.18,
  width,
  innerX: half - width,
  innerZ: lobby.northZ + width,
  slabs: [
    floorRectangle(-half, lobby.northZ, half, lobby.northZ + width),
    ...[-1, 1].map(side => {
      const x = side * (half - width / 2)
      return floorRectangle(x - width / 2, lobby.northZ + width, x + width / 2, lobby.southZ)
    }),
  ],
} as const

/** There is no ceiling slab under the cantilever. Even just below its exposed soffit, visitors and loose works are on the ground story. */
export const lobbyBalconyFloor = (x: number, y: number, z: number) => (y >= lobbyBalcony.soffitY && lobbyBalcony.slabs.some(slab => onFloorRectangle(slab, x, z)) ? lobbyBalcony.floorY : undefined)
