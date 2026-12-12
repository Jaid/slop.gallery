import AuroraRing from './AuroraRing.ts'
import BraidRing from './BraidRing.ts'
import CometsRing from './CometsRing.ts'
import EclipseRing from './EclipseRing.ts'
import EnergyRing from './EnergyRing.ts'
import FirefliesRing from './FirefliesRing.ts'
import GlitchRing from './GlitchRing.ts'
import NeonRing from './NeonRing.ts'
import NoneRing from './NoneRing.ts'
import PrismRing from './PrismRing.ts'
import RipplesRing from './RipplesRing.ts'
import ShockwaveRing from './ShockwaveRing.ts'
import ShootingStarsRing from './ShootingStarsRing.ts'
import SpeckleRing from './SpeckleRing.ts'
import VaporRing from './VaporRing.ts'

/**
 * Every portal ring there is, of which each moment of a fusion draws one in every portal of a game, see `moments.ts`, unless it draws none.
 * The order counts: seeds roll the landing’s by their place in it, and the default seed takes the first.
 */
export const portalRings = [
  new SpeckleRing,
  new ShockwaveRing,
  new BraidRing,
  new ShootingStarsRing,
  new PrismRing,
  new EnergyRing,
  new RipplesRing,
  new CometsRing,
  new VaporRing,
  new EclipseRing,
  new GlitchRing,
  new AuroraRing,
  new FirefliesRing,
  new NeonRing,
] as const
/** no ring at all, for a moment that sends out no shockwave, which no seed rolls */
export const noneRing = new NoneRing
/** what a moment of a fusion may draw: one of the portal rings, or none */
export const ringChoices = [...portalRings, noneRing] as const

/** the id of what a moment of a fusion may draw: one of the portal rings, or `none` */
export type PortalRingId = typeof ringChoices[number]['id']
/** what a moment of a fusion draws by itself: one of the portal rings or none, by its id, or `rolled` for the one the environment seed rolls for it */
export type RingDesign = PortalRingId | 'rolled'

export type {default as PortalRing, RingInputs} from './base/PortalRing.ts'
