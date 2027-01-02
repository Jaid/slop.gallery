import type {Wall, WallReservation} from '#src/lib/placement/wallGeometry.ts'
import type {RoomWall} from '../base/Room.ts'

import {corniceBands} from '#src/lib/gallery/architectureDimensions.ts'
import {bastionCurve, bastionMouth} from '#src/lib/gallery/bastion.ts'
import {bastionNetwork, lodgeSpur, lodgeSpurEnd} from '#src/lib/gallery/bastionNetwork.ts'
import {cisternDomeHeight, cisternWalls} from '#src/lib/gallery/cistern/cistern.ts'
import {climbMouth} from '#src/lib/gallery/climb.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'
import {routeCurveTolerance, routeRibDepth} from '#src/lib/gallery/passages/RoutedPassage.ts'
import vaultOpening from '#src/lib/gallery/passages/vaultOpening.ts'
import {wallPosition} from '#src/lib/placement/wallGeometry.ts'

import {localWalls} from '../lib/walls.ts'

/** The Bastion’s taller stone skirting: 30 cm lower band and 10 cm projecting cap. */
export const bastionBaseboard = {
  baseboardCapHeight: 0.1,
  baseboardHeight: 0.4,
} as const

/** A strip behind the passage’s stonework, in meters along the wall and above its foot. */
const reserve = (from: number, to: number, bottom: number, height: number): WallReservation => ({
  u: (from + to) / 2,
  width: to - from,
  bottom,
  height,
  profile: 'rectangle',
  reason: 'frame',
})
/** The ribs emerge from the curve’s outer walls at least 25 cm above the spring, 3.45 m above the paving on the level stretch behind the gate. */
const curveVaultHeight = (x: number, z: number) => {
  const {y, height} = bastionCurve.stationAt(x, z)!
  return y + height - bastionCurve.width / 2 + 0.25
}
/** The straight picture walls and the height of the vault over each, in world meters. */
const pictureWalls = new Map([
  ['bastion-curve_wall_1', curveVaultHeight],
  ['bastion-curve_wall_2', curveVaultHeight],
  ['bastion-curve_wall_3', curveVaultHeight],
  ['bastion-curve_wall_15', curveVaultHeight],
  ['bastion-cistern_flat', cisternDomeHeight],
])
/** Between each pair of knots of the skirting, keep the higher end of its cap and the lower end of the vault clear. */
const pictureWall = (wall: Wall): Wall => {
  const vaultHeight = pictureWalls.get(wall.id)
  if (!vaultHeight) {
    return wall
  }
  const profile = wall.baseboardProfile ?? [[-wall.width / 2, 0], [wall.width / 2, 0]]
  const limits = profile.map(([u, floor]) => {
    const [x, , z] = wallPosition(wall, u, 0, 0)
    return {
      u,
      floor,
      vault: vaultHeight(x, z) - wall.center[1],
    }
  })
  const reservations = limits.slice(1).flatMap((right, index) => {
    const left = limits[index]
    const floor = Math.max(left.floor, right.floor)
    return [
      ...floor > 0 ? [reserve(left.u, right.u, 0, floor + bastionBaseboard.baseboardHeight)] : [],
      reserve(left.u, right.u, Math.min(left.vault, right.vault), wall.height),
    ]
  })
  return {
    ...wall,
    sticky: true,
    reservations,
  }
}
// The connected passage network’s walls, the end of the spur toward the Lodge and the cistern’s.
const network = bastionNetwork.flatMap(passage => passage.walls)
const walls = localWalls('bastion', roomOrigins.bastion, [...network, lodgeSpurEnd, ...cisternWalls].map(pictureWall))
// Opposite the Lodge’s side window the barrel is bare up to the last rib at the blind end, which meets the wall’s face 2.27 m up.
const spur = walls['lodge-spur_wall_3']
const arch = vaultOpening(lodgeSpur.width, lodgeSpur.route.end.height)
const rib = -spur.width / 2 + (lodgeSpur.route.length - lodgeSpur.ribs.at(-1)!)
spur.sticky = true
spur.hangingTop = arch.height - arch.rise
spur.reservations = [reserve(rib - routeRibDepth / 2, rib + routeRibDepth / 2, 2.27, spur.height)]
/** The flat-roofed elbow takes works, but not the short stretch past it under the arch. Keep the placard close enough for a small landscape to fit under the cornice. */
function elbow(wall: RoomWall, width: number, end: -1 | 1, beside: Array<WallReservation> = []) {
  const half = wall.width / 2
  wall.sticky = true
  wall.placardGap = 0.06
  wall.reservations = [end === 1 ? reserve(width - half, half, 0, wall.height) : reserve(-half, half - width, 0, wall.height), ...beside]
}
elbow(walls.mouth_wall_2, bastionMouth.width, 1)
// Inside the turns of both mouths, the vaults cover the walls up to the corner, which a cornice mitered round it would pierce.
for (const wall of [walls.mouth_wall_0, walls.mouth_wall_1, walls.climb_mouth_wall_0, walls.climb_mouth_wall_1]) {
  wall.cornice = false
}
// The west wall is bare up to the ceiling. The cornice over the gate still ends against it.
const west = walls.climb_mouth_wall_3
const corner = west.width / 2
elbow(west, climbMouth.width, -1, corniceBands.map(({drop, front, height}) => {
  const y = west.height - drop
  return reserve(corner - front, corner, y - height / 2, y + height / 2)
}))
west.cornice = false
west.hangingTop = west.height

// Every wall is cut as coarsely as the routed passages’ curved walls, round its openings too.
export default Object.fromEntries(Object.entries(walls).map(([id, wall]) => [id, {
  curveTolerance: routeCurveTolerance,
  ...wall,
  ...bastionBaseboard,
}]))
