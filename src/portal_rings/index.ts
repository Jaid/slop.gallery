import BraidRing from './BraidRing.ts'
import EnergyRing from './EnergyRing.ts'
import PrismRing from './PrismRing.ts'
import ShockwaveRing from './ShockwaveRing.ts'
import ShootingStarsRing from './ShootingStarsRing.ts'
import SpeckleRing from './SpeckleRing.ts'

/**
 * Every portal ring there is, of which each moment of a fusion draws one in every portal of a game, see `moments.ts`.
 * The order counts: seeds roll the landing’s by their place in it, and the default seed takes the first.
 */
export const portalRings = [
  new SpeckleRing,
  new ShockwaveRing,
  new BraidRing,
  new ShootingStarsRing,
  new PrismRing,
  new EnergyRing,
] as const

/** the id of one of the portal rings */
export type PortalRingId = typeof portalRings[number]['id']

export type {default as PortalRing, RingInputs} from './base/PortalRing.ts'
