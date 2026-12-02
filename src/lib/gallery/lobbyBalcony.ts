import {antechamberStairs} from './antechamber.ts'
import lobby from './lobby.ts'
import {vaultRibs} from './lobbyVault.ts'

/** The remote end of the balcony is over the closed entrance; the near end opens into the Hallway. */
export const lobbyBalcony = {
  floorY: 2 * antechamberStairs.start[1],
  thickness: 0.26,
  /** half extents of the open well, in the Lobby’s local plan, and how far its inside corners are clipped */
  well: {
    halfWidth: 5.25,
    halfLength: 16.8,
    chamfer: 0.85,
  },
  /** the upper door through the east end of the south lunette */
  entrance: {
    x: 6.05,
    width: 2.4,
    height: 2.82,
    rise: 0.34,
  },
  guardHeight: 1.13,
  pierWidth: 0.28,
  portraitArea: 7500,
} as const

/** The chamfered well and any parallel outline inset into the surrounding floor by `offset`. */
export function balconyWell(offset = 0) {
  const {halfWidth, halfLength, chamfer} = lobbyBalcony.well
  const x = halfWidth + offset
  const z = halfLength + offset
  const cut = chamfer + offset * (2 - Math.SQRT2)
  return [[-x + cut, -z], [x - cut, -z], [x, -z + cut], [x, z - cut], [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut]] as const
}

/** The height of the deck beneath the point in the museum’s plan, or undefined in the open well or outside the Lobby. */
export function lobbyBalconyFloor(x: number, z: number) {
  if (Math.abs(x) > lobby.width / 2 || z < lobby.northZ || z > lobby.southZ) {
    return
  }
  const {halfWidth, halfLength, chamfer} = lobbyBalcony.well
  const u = Math.abs(x)
  const v = Math.abs(z - (lobby.southZ + lobby.northZ) / 2)
  if (u >= halfWidth || v >= halfLength || u + v >= halfWidth + halfLength - chamfer) {
    return lobbyBalcony.floorY
  }
}

/** The pilasters below the vault’s transverse ribs. The middle of each intervening bay is clear for a small work. */
export const balconyPiers = vaultRibs().filter(rib => !rib.wallArch).map(rib => rib.z)
