import {DEGREES_TO_RADIANS as degrees} from 'math'

import {wallFace, wallTop} from './architectureDimensions.ts'
import lobby from './lobby.ts'

/** Inner face of the long walls, measured from the room’s axis. The upper picture walls continue on this plane. */
const halfSpan = lobby.width / 2 - wallFace
/** Inner face of the end walls, measured from the room center. */
const halfLength = (lobby.southZ - lobby.northZ) / 2 - wallFace
const springY = wallTop
const glazingDepth = 0.2
const shell = 0.35
/**
 * The Lobby’s glazed barrel vault, in meters relative to the room center at floor level.
 *
 * Only the crown is curved. Flat stone returns carry it over the vertical picture walls. Transverse ribs span the glazed bays every 4 m, showing the sky and letting the sun in. A lunette closes each end; the north one is pierced by a clear wheel-rose window.
 *
 * Angles around the vault’s axis (z) are measured from +x: 0 is the east springing, π/2 the crown, π the west springing.
 */
const lobbyVault = {
  halfSpan,
  halfLength,
  springY,
  /** radius of the arch before the ribs project into the room */
  radius: halfSpan,
  crownY: springY + halfSpan,
  bay: 4,
  rib: {
    width: 0.56,
    /** how far a rib hangs below the arch */
    depth: 0.3,
    /** gilt fillets run along both edges of a rib’s soffit: their width, how far they stand proud and their inset from the edge */
    bead: 0.05,
    fillet: 0.012,
    beadInset: 0.08,
  },
  /** the spine rib along the crown, of the ribs’ profile but wider */
  spine: 1.1,
  /** how far the glass sits behind the ribs */
  glazingDepth,
  /** depth of the lunette masonry beyond the glazing */
  shell,
  /** outer radius of the masonry arch closing each end */
  outerRadius: halfSpan + glazingDepth + shell,
  /** the south lunette stays short of the Hallway’s papered wall face behind it */
  southLunetteThickness: wallFace * 2 - 0.01,
  glazing: {
    /** the glazed span reaches this angle on either side of the crown, between the curbs over the picture walls */
    halfAngle: 60 * degrees,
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
    rise: 3.75,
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

/** Every transverse rib, north to south: the wall arches at both ends and one over each stone pier of the balcony. */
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

/** The clear stretches between neighboring ribs, as [north, south] z, which the glazing and the picture bays below share. */
export function vaultBays(): Array<readonly [number, number]> {
  const ribs = vaultRibs()
  const half = lobbyVault.rib.width / 2
  return ribs.slice(1).map((rib, i) => [ribs[i].z + half, rib.z - half] as const)
}

/** Angle where the glazed band meets the east flank; the west one mirrors it at π minus this. */
export const glazingStart = Math.PI / 2 - lobbyVault.glazing.halfAngle

/** The radial cut at the foot of the curb. A short, flat return runs from here out to the top of the vertical wall, rather than curving down into the picture gallery. */
export const curbAngle = glazingStart - lobbyVault.rib.width / (2 * halfSpan)
export const shoulder = {
  innerX: (halfSpan - lobbyVault.rib.depth) * Math.cos(curbAngle),
  y: springY + (halfSpan - lobbyVault.rib.depth) * Math.sin(curbAngle),
  backX: (halfSpan + glazingDepth) * Math.cos(curbAngle),
  top: springY + (halfSpan + glazingDepth) * Math.sin(curbAngle),
} as const

/** Clear height of the roof between ribs, or of its flat return beyond the curb. */
export function vaultHeight(x: number) {
  return Math.abs(x) > shoulder.innerX ? shoulder.y : springY + Math.sqrt(halfSpan ** 2 - x ** 2)
}

/**
 * Three great chandeliers hang on long rods where arches cross the spine rib, one over the room’s center and two 8 m to either side. The north one hangs right over the glass floor above the Oculus.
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
