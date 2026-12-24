import type {InhalationId} from '#src/inhalations/choice.ts'
import type {FusionTiming} from '../../gallery/fusion/timing.ts'

import {implosion, introSeconds} from '../../gallery/fusion/intro.ts'

/** All the scores the worker can play, including those not assigned to a stream yet. */
export const cueIds = ['backwash', 'cavitation', 'flashboil', 'prism', 'eventide', 'railgun', 'continuum', 'redline'] as const
export type CueId = typeof cueIds[number]
export const sampleRate = 48_000

/** Use the actual introduction beat so the three-ingredient version gets the longer score. */
export function scoreWindow(timing: FusionTiming) {
  const start = introSeconds(implosion, timing)
  const end = introSeconds(timing.rhythm.beats[0], timing)
  return {
    start,
    end,
    length: Math.round(end * sampleRate) - Math.round(start * sampleRate),
  }
}

/** The score follows the stream that actually draws, never a second roll. */
export const soundFor: Record<InhalationId, CueId> = {
  wellspring: 'backwash',
  astrolabe: 'prism',
  starfall: 'prism',
  stormcall: 'cavitation',
  slipstream: 'flashboil',
  rupture: 'prism',
  attractor: 'prism',
  andromeda: 'prism',
  roche: 'prism',
  fission: 'prism',
}
