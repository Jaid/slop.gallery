import type {LandingRingId} from '../index.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {landingRings} from '../index.ts'

const landingRingSchema = optis({
  defaults: {
    landing_ring: '',
  },
  normalizations: {
    landing_ring(value: unknown): LandingRingId | '' {
      return landingRings.find(ring => ring.id === value)?.id ?? ''
    },
  },
})

/** Reads the `?landing_ring`, the id of the landing ring every portal draws whatever the seed rolls, for looking at any of them in any game; empty for none or an id no landing ring has. */
export function readLandingRing(input: URL | string = typeof location === 'undefined' ? '' : location.href): LandingRingId | '' {
  return readPermalink(input, {schema: landingRingSchema}).landing_ring
}

/** the id of the landing ring `?landing_ring` has every portal draw, read once at startup, or empty */
export const forcedLandingRing = readLandingRing()
