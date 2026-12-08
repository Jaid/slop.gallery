import type {LandingRingId} from '#src/landing_rings/index.ts'

import {landingRings} from '#src/landing_rings/index.ts'
import {forcedLandingRing} from '#src/landing_rings/lib/forcedLandingRing.ts'

import {environmentRandom, isDefaultSeed} from '../../environmentSeed.ts'
import {environmentSeed} from '../../gameSeed.ts'

/** The id of the landing ring that greets the ring of silk’s landing in every portal in the environment of `seed`: every seed rolls one of the landing rings there are, but the default seed takes the first of them, unless `?landing_ring` asks for one of them, `forced`. */
export function landingRingId(seed: number, forced: LandingRingId | '' = forcedLandingRing): LandingRingId {
  if (forced) {
    return forced
  }
  if (isDefaultSeed(seed)) {
    return landingRings[0].id
  }
  return environmentRandom(seed).makeChild(['fusion', 'landing-ring']).rollItem(landingRings.map(ring => ring.id))
}

/** the landing ring this game’s seed rolled, the only one any portal draws, so a page compiles one */
export const landingRing = landingRings.find(ring => ring.id === landingRingId(environmentSeed))!
