import type {PortalRingId} from '../index.ts'
import type {RingMoment} from '../moments.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {portalRings} from '../index.ts'
import {ringMoments} from '../moments.ts'

/** the portal rings the query has every portal draw at some of the moments, by moment */
export type ForcedPortalRings = Partial<Record<RingMoment, PortalRingId>>

const ringId = (value: unknown): PortalRingId | '' => portalRings.find(ring => ring.id === value)?.id ?? ''
const portalRingsSchema = optis({
  defaults: {
    introduction_ring: '',
    catch_ring: '',
    landing_ring: '',
    brewing_ring: '',
    climax_ring: '',
  },
  normalizations: {
    introduction_ring: ringId,
    catch_ring: ringId,
    landing_ring: ringId,
    brewing_ring: ringId,
    climax_ring: ringId,
  },
})

/** Reads `?introduction_ring`, `?catch_ring`, `?landing_ring`, `?brewing_ring` and `?climax_ring`, each the id of the portal ring every portal draws at that moment whatever the game has it draw, for looking at any of them at any moment in any game; a moment left out, or told an id no portal ring has, keeps its own. */
export function readForcedPortalRings(input: URL | string = typeof location === 'undefined' ? '' : location.href): ForcedPortalRings {
  const parameters = readPermalink(input, {schema: portalRingsSchema})
  const forced: ForcedPortalRings = {}
  for (const moment of ringMoments) {
    const id = parameters[`${moment}_ring`]
    if (id) {
      forced[moment] = id
    }
  }
  return forced
}

/** the portal rings the query has every portal draw at some of the moments, read once at startup */
export const forcedPortalRings = readForcedPortalRings()
