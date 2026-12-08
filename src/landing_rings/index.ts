import BraidRing from './BraidRing.ts'
import EnergyRing from './EnergyRing.ts'
import PrismRing from './PrismRing.ts'
import ShockwaveRing from './ShockwaveRing.ts'
import ShootingStarsRing from './ShootingStarsRing.ts'
import SpeckleRing from './SpeckleRing.ts'

/**
 * Every landing ring there is, one of which greets the ring of silk’s landing in every portal of a game.
 * The order counts: seeds roll them by their place in it, and the default seed takes the first.
 */
export const landingRings = [
  new SpeckleRing,
  new ShockwaveRing,
  new BraidRing,
  new ShootingStarsRing,
  new PrismRing,
  new EnergyRing,
] as const

/** the id of one of the landing rings */
export type LandingRingId = typeof landingRings[number]['id']

export type {default as LandingRing, RingInputs} from './base/LandingRing.ts'
