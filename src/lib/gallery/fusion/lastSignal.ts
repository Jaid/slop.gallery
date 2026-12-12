import type {FusionTiming} from './timing.ts'

import {clamp} from 'math'

import {vanished} from './timing.ts'

/** Length of the diffraction spikes at full charge and radius of the white dot relative to them. */
export const spikeLength = 0.98
export const dotRadius = 0.09

export type LastSignal = NonNullable<ReturnType<typeof lastSignal>>

/** Last Signal: the vertical deflection of a tube TV goes first, then the horizontal. The phosphors hold a white dot for the last instant. The screen and the glow share the delivered radius `unit`, independent of the latest shockwave. */
export function lastSignal(elapsed: number, emergedAt: number, timing: Pick<FusionTiming, 'delivery' | 'vanish'>, unit: number) {
  if (elapsed < emergedAt + timing.delivery) {
    return
  }
  // Count back from the end so the last dot is gone exactly on the closing frame, even when the ring or party keeps the fusion alive.
  const left = emergedAt + vanished(timing) - elapsed
  const progress = timing.vanish > 0 ? clamp(1 - left / timing.vanish, 0, 1) : 1
  // Match the phosphors’ WGSL smoothstep, not the quintic fade of the room lights.
  const rise = (from: number, to: number) => {
    const t = clamp((progress - from) / (to - from), 0, 1)
    return t * t * (3 - 2 * t)
  }
  const flat = rise(0.095, 0.51)
  const height = 1 - flat + 0.065 * rise(0, 0.12) * (1 - rise(0.12, 0.27))
  const width = (1 + flat * 0.27) * (1 - rise(0.56, 0.82))
  const charge = rise(0.69, 0.8) * (1 - rise(0.8, 1))
  return {
    progress,
    width,
    height,
    charge,
    unit,
    // The horizontal radius for the timeline and rings held at the rim, excluding the spikes around the dot.
    size: unit * Math.max(width, charge * spikeLength * dotRadius),
    lens: 1 - rise(0, 0.38),
  }
}
