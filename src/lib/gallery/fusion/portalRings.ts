import type {PortalRing, PortalRingId} from '#src/portal_rings/index.ts'
import type {ForcedPortalRings} from '#src/portal_rings/lib/forcedPortalRings.ts'
import type {RingMoment} from '#src/portal_rings/moments.ts'

import {portalRings, ringChoices} from '#src/portal_rings/index.ts'
import {forcedPortalRings} from '#src/portal_rings/lib/forcedPortalRings.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

import {environmentRandom, isDefaultSeed} from '../../environmentSeed.ts'
import {environmentSeed} from '../../gameSeed.ts'
import feel from './feel.ts'

/** the portal ring each moment of a fusion draws, or none */
export type MomentRings = Record<RingMoment, PortalRing>

/** The ids of the portal rings every portal in the environment of `seed` draws at the moments of its fusion: each moment’s design in the feel, which rolls the landing’s by the seed (see {@link rolledRingId}), has none at the consumption and the vanish and the shockwave at every other moment, unless the query asks for others, `forced`. */
export function portalRingIds(seed: number, forced: ForcedPortalRings = forcedPortalRings): Record<RingMoment, PortalRingId> {
  const designed = Object.fromEntries(ringMoments.map(moment => {
    const {design} = feel.rings[moment]
    return [moment, design === 'rolled' ? rolledRingId(seed, moment) : design]
  })) as Record<RingMoment, PortalRingId>
  return {
    ...designed,
    ...forced,
  }
}

/** The id of the portal ring every portal in the environment of `seed` draws at the moment if its design has the seed roll it, like the landing’s: every seed rolls one of the portal rings there are for each such moment, but the default seed takes the first of them. */
export function rolledRingId(seed: number, moment: RingMoment): PortalRingId {
  if (isDefaultSeed(seed)) {
    return portalRings[0].id
  }
  return environmentRandom(seed).makeChild(['fusion', `${moment}-ring`]).rollItem(portalRings.map(ring => ring.id))
}

const ids = portalRingIds(environmentSeed)
/** the portal rings every portal of this game draws at the moments of its fusion, as its seed has them, the only ones any portal compiles */
export const momentRings: Readonly<MomentRings> = Object.fromEntries(ringMoments.map(moment => [moment, ringChoices.find(ring => ring.id === ids[moment])!])) as MomentRings
