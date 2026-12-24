import type {InhalationId} from '#src/inhalations/choice.ts'
import type {FusionTiming} from '../../gallery/fusion/timing.ts'

import {implosion, introSeconds} from '../../gallery/fusion/intro.ts'
import {fusionPulse} from '../../gallery/fusion/timing.ts'

/** All the scores the worker can play. */
export const cueIds = ['backwash', 'bullettime', 'fireworks', 'highvoltage', 'glasshouse', 'jetstream', 'flashboil'] as const
export type CueId = typeof cueIds[number]
export const sampleRate = 48_000
/** how long a score rings on past the first introduction, in seconds: a pulse and a half, over which it gives way to the ingredients */
export const linger = 1.5 * fusionPulse

/** Use the actual introduction beat so the three-ingredient version gets the longer score. What rings on after it isn’t part of its length. */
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
  astrolabe: 'bullettime',
  starfall: 'fireworks',
  stormcall: 'highvoltage',
  slipstream: 'fireworks',
  rupture: 'glasshouse',
  attractor: 'jetstream',
  andromeda: 'fireworks',
  roche: 'flashboil',
  fission: 'fireworks',
}
