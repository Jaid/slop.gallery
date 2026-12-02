import {DEGREES_TO_RADIANS as degrees} from 'math'

import {wallFace, wallTop} from './architectureDimensions.ts'
import lobby from './lobby.ts'

/** Inner face of the long walls, measured from the room’s axis. The vault springs from this plane. */
const halfSpan = lobby.width / 2 - wallFace
/** Inner face of the end walls, measured from the room center. */
const halfLength = (lobby.southZ - lobby.northZ) / 2 - wallFace
const springY = wallTop
const bedRadius = halfSpan + 0.2
const glazingHalfAngle = 60 * degrees
const shell = 0.35
/**
 * The Lobby’s barrel vault, in meters relative to the room center at floor level.
 *
 * The glazed crown and its transverse ribs keep the original barrel’s radius. Straight shoulders carry the curved section out to
 * the balcony’s upright walls. A lunette closes each end; the north one is pierced by a clear wheel-rose window.
 *
 * Angles around the vault’s axis (z) are measured from +x: 0 is the east springing, π/2 the crown, π the west springing.
 */
const lobbyVault = {
  halfSpan,
  halfLength,
  springY,
  /** radius of the original barrel, measured from its springing line */
  radius: halfSpan,
  crownY: springY + halfSpan,
  bay: 4,
  rib: {
    width: 0.56,
    /** how far a rib hangs below the reference circle */
    depth: 0.3,
    /** gilt fillets run along both edges of a rib’s soffit: their width, how far they stand proud and their inset from the edge */
    bead: 0.05,
    fillet: 0.012,
    beadInset: 0.08,
  },
  /** the spine rib along the crown, of the ribs’ profile but wider */
  spine: 1.1,
  /** radius of the outer face of the ribs and the glass behind them */
  bedRadius,
  /** shell thickness allowed behind the ribs at the lunettes */
  shell,
  outerRadius: bedRadius + shell,
  /** the south lunette stays inside the wall it shares with the taller Antechamber, short of that room’s face */
  southLunetteThickness: wallFace * 2 - 0.01,
  glazing: {
    /** the glazed span reaches this angle on either side of the crown, leaving the shoulders and display walls under its flanks */
    halfAngle: glazingHalfAngle,
    /** a longitudinal rib on either side of the spine, at this angle from the crown */
    purlin: 32 * degrees,
    /** size of the panes the bars divide every field into, and of the glass’s cast panes */
    pane: 1,
    bar: {
      width: 0.032,
      depth: 0.045,
    },
    /** heavier bars around every field */
    rim: 0.065,
    /** a bronze ring in the middle of every field */
    medallion: 0.34,
  },
  rose: {
    /** height of the center above the springing line */
    rise: 3.4,
    radius: 2.5,
    lunetteThickness: 0.4,
    /** bronze glazing bars: spokes from the gilt hub ring, a wheel across them and a small ring between each pair at the rim */
    spokes: 12,
    hub: 0.62,
    wheel: 1.54,
    foil: 0.3,
    bar: 0.035,
  },
} as const

export type VaultRib = {
  /** wall arches stand against the end walls and frame the lunettes */
  wallArch: boolean
  /** center along the room’s axis */
  z: number
}

/** Every transverse rib, north to south: the wall arches at both ends and one over each pilaster. */
export function vaultRibs(): Array<VaultRib> {
  const {bay, rib} = lobbyVault
  // Centered on the room, on the 4 m grid of its floor tiles.
  const count = Math.floor((halfLength - rib.width) / bay)
  const inner = Array.from({length: count * 2 + 1}, (_, i) => (i - count) * bay)
  return [
    {
      z: -halfLength + rib.width / 2,
      wallArch: true,
    },
    ...inner.map(z => ({
      z,
      wallArch: false,
    })),
    {
      z: halfLength - rib.width / 2,
      wallArch: true,
    },
  ]
}

/** The clear stretches between neighboring ribs, as [north, south] z, where the glazing sits. */
export function vaultBays(): Array<readonly [number, number]> {
  const ribs = vaultRibs()
  const half = lobbyVault.rib.width / 2
  return ribs.slice(1).map((rib, i) => [ribs[i].z + half, rib.z - half] as const)
}

/** Angle where the glazed band meets the east flank; the west one mirrors it at π minus this. */
export const glazingStart = Math.PI / 2 - lobbyVault.glazing.halfAngle

const curb = glazingStart - lobbyVault.rib.width / 2 / lobbyVault.radius
const soffit = lobbyVault.radius - lobbyVault.rib.depth
/** The level shoulder meets the outer edge of the glazed crown’s curb, without moving the ribs or skylight. */
export const lobbyShoulder = {
  angle: curb,
  innerX: soffit * Math.cos(curb),
  innerY: springY + soffit * Math.sin(curb),
  joinX: bedRadius * Math.cos(curb),
  topY: springY + bedRadius * Math.sin(curb),
} as const

/** Height on the reference circle of the original barrel, before the balcony’s flat shoulders. */
export function vaultHeight(x: number) {
  const {radius} = lobbyVault
  return springY + Math.sqrt(Math.max(0, radius * radius - x * x))
}

/**
 * Three great chandeliers hang on long rods where arches cross the spine rib, one over the room’s center and two 8 m to
 * either side. The north one hangs right over the glass floor above the Oculus.
 */
export const lobbyChandeliers = {
  /** z relative to the room center */
  offsets: [-8, 0, 8],
  /** height of each chandelier’s hub above the floor */
  y: 8.5,
  /** height of each chandelier’s light above the floor, below its hub so it reaches past the candle ring */
  lightY: 6.6,
  /** where the rods meet the spine rib’s soffit */
  anchorY: lobbyVault.crownY - lobbyVault.rib.depth,
} as const

export default lobbyVault
