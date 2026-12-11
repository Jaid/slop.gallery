import type {PortalRingId} from '../index.ts'
import type {RingMoment} from '../moments.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {ringChoices} from '../index.ts'
import {ringMoments} from '../moments.ts'

/** the portal rings the query has every portal draw at some of the moments, by moment, `none` for none */
export type ForcedPortalRings = Partial<Record<RingMoment, PortalRingId>>

const ringId = (value: unknown): PortalRingId | '' => ringChoices.find(ring => ring.id === value)?.id ?? ''
const portalRingsSchema = optis({
  defaults: {
    emergence_ring: '',
    inhalation_ring: '',
    introduction_ring: '',
    catch_ring: '',
    landing_ring: '',
    brewing_ring: '',
    consumption_ring: '',
    climax_ring: '',
    vanish_ring: '',
  },
  normalizations: {
    emergence_ring: ringId,
    inhalation_ring: ringId,
    introduction_ring: ringId,
    catch_ring: ringId,
    landing_ring: ringId,
    brewing_ring: ringId,
    consumption_ring: ringId,
    climax_ring: ringId,
    vanish_ring: ringId,
  },
})

/** Reads `?emergence_ring`, `?inhalation_ring`, `?introduction_ring`, `?catch_ring`, `?landing_ring`, `?brewing_ring`, `?consumption_ring`, `?climax_ring` and `?vanish_ring`, each the id of the portal ring every portal draws at that moment whatever the game has it draw, or `none` for none, for looking at any of them at any moment in any game; a moment left out, or told an id no portal ring has, keeps its own. */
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
