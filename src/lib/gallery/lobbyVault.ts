import {DEGREES_TO_RADIANS as degrees} from 'math'

import {wallFace, wallTop} from './architectureDimensions.ts'
import lobby from './lobby.ts'

/** Inner face of the long walls, measured from the room’s axis. The vault springs from this plane. */
const halfSpan = lobby.width / 2 - wallFace
/** Inner face of the end walls, measured from the room center. */
const halfLength = (lobby.southZ - lobby.northZ) / 2 - wallFace
const springY = wallTop
const recess = 0.2
const shell = 0.35
/**
 * The Lobby’s glazed barrel vault over its attic walls, in meters relative to the room center at floor level.
 *
 * A semicircular vault springs from the wall faces right on top of the walls’ cornice, and a glazed band runs along its crown,
 * showing the sky and letting the sun in, with transverse ribs spanning it every 4 m. Below the glazing, the flanks rise as plain
 * attic walls (see {@link vaultAttic}), which carry small works, under a flat stone soffit that meets the curb rib along the
 * glazing’s edge. A lunette closes each end; the north one is pierced by a clear wheel-rose window, the south one by the doorway
 * from the Hallway onto the balcony along the west attic.
 *
 * Angles around the vault’s axis (z) are measured from +x: 0 is the east springing, π/2 the crown, π the west springing.
 */
const lobbyVault = {
  halfSpan,
  halfLength,
  springY,
  /** radius the ribs are measured from, the walls’ faces at the springing */
  radius: halfSpan,
  crownY: springY + halfSpan,
  bay: 4,
  rib: {
    width: 0.56,
    /** how far a rib hangs below the radius */
    depth: 0.3,
    /** gilt fillets run along both edges of a rib’s soffit: their width, how far they stand proud and their inset from the edge */
    bead: 0.05,
    fillet: 0.012,
    beadInset: 0.08,
  },
  /** the spine rib along the crown, of the ribs’ profile but wider */
  spine: 1.1,
  /** how far behind the radius the glass lies, in the ribs’ rebates */
  recess,
  /** shell thickness behind the glass, which the lunettes reach */
  shell,
  /** outer radius of the vault, which the lunettes reach */
  outerRadius: halfSpan + recess + shell,
  /** the south lunette stays inside the wall it shares with the taller Antechamber and the Hallway, ending in the plane between both rooms, so the reveal of the doorway through it meets the Hallway wall’s reveal instead of overlapping it */
  southLunetteThickness: wallFace,
  glazing: {
    /** the glazed span reaches this angle on either side of the crown, leaving an attic low on each flank */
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

const curbSoffit = lobbyVault.radius - lobbyVault.rib.depth
const atticTop = glazingStart - lobbyVault.rib.width / 2 / lobbyVault.radius
/**
 * The flanks below the glazing, east side; the west one mirrors it: a plain attic wall standing on the wall below, in its plane, up to a flat stone soffit, which reaches in to the lower edge of the curb rib’s soffit.
 * A stone closure fills the corner over the soffit, from the plane behind the attic up to where the glass begins on the curb’s back.
 */
export const vaultAttic = {
  /** the angle of the curb rib’s lower edge */
  top: atticTop,
  /** the height of the soffit and of the top of the attic walls under it */
  soffitY: springY + curbSoffit * Math.sin(atticTop),
  /** how far from the axis the soffit reaches in, to the lower edge of the curb rib’s soffit */
  soffitX: curbSoffit * Math.cos(atticTop),
  /** the middle of the wall each attic shares with the Vesper or the Banquet, which the closure reaches back to */
  backX: halfSpan + wallFace,
  /** where the glass begins on the curb’s back, the closure’s inner corner on top */
  roof: [(halfSpan + recess) * Math.cos(glazingStart), springY + (halfSpan + recess) * Math.sin(glazingStart)] as const,
} as const

/** Height of a point on the vault’s inner face, or the springing height beyond it. */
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
