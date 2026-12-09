import type {PortalRing, PortalRingId} from '#src/portal_rings/index.ts'
import type {ForcedPortalRings} from '#src/portal_rings/lib/forcedPortalRings.ts'
import type {RingMoment} from '#src/portal_rings/moments.ts'

import {portalRings, ringChoices} from '#src/portal_rings/index.ts'
import {forcedPortalRings} from '#src/portal_rings/lib/forcedPortalRings.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

import {environmentRandom, isDefaultSeed} from '../../environmentSeed.ts'
import {environmentSeed} from '../../gameSeed.ts'

/** the portal ring each moment of a fusion draws, or none */
export type MomentRings = Record<RingMoment, PortalRing>

/** The id of the portal ring that greets the ring of silk’s landing in every portal in the environment of `seed`: every seed rolls one of the portal rings there are, but the default seed takes the first of them. */
export function landingRingId(seed: number): PortalRingId {
  if (isDefaultSeed(seed)) {
    return portalRings[0].id
  }
  return environmentRandom(seed).makeChild(['fusion', 'landing-ring']).rollItem(portalRings.map(ring => ring.id))
}

/** The ids of the portal rings every portal in the environment of `seed` draws at the moments of its fusion: the landing’s rolled by the seed, see {@link landingRingId}, none at the consumption and the vanish and the shockwave at every other moment, unless the query asks for others, `forced`. */
export function portalRingIds(seed: number, forced: ForcedPortalRings = forcedPortalRings): Record<RingMoment, PortalRingId> {
  return {
    emergence: 'shockwave',
    introduction: 'shockwave',
    catch: 'shockwave',
    landing: landingRingId(seed),
    brewing: 'shockwave',
    consumption: 'none',
    climax: 'shockwave',
    vanish: 'none',
    ...forced,
  }
}

const ids = portalRingIds(environmentSeed)
/** the portal rings every portal of this game draws at the moments of its fusion, as its seed has them, the only ones any portal compiles */
export const momentRings: Readonly<MomentRings> = Object.fromEntries(ringMoments.map(moment => [moment, ringChoices.find(ring => ring.id === ids[moment])!])) as MomentRings
