import type {Vec3} from 'math'

import {lerp} from 'math'

export const chambers = 16
export const perTurn = 9
const tau = 2 * Math.PI
const growth = 0.185
const previousTurn = Math.exp(-tau * growth)

/** Unroll the shell onto a strip of squares: along counts chambers, across runs from the previous turn to the keel and depth goes into the cut. All three coordinates follow the stone, including through the curled lip. */
export function whorl(along: number, across: number, depth: number): Vec3 {
  const belly = Math.sin(Math.PI * across)
  const angleFromLip = (along - chambers) * tau / perTurn - 0.56 * belly * (1.18 - 0.48 * across)
  const outer = 2.16 * Math.exp(growth * angleFromLip)
  const inner = outer * previousTurn
  const r = lerp(inner, outer, across)
  // Roll the edge by swelling and turning the whole section, rather than offsetting a contour into the narrow clefts at either end of the spiral.
  const roll = 4 * depth * (1 - depth)
  const angle = 1.73 + angleFromLip + 0.053 * (r - 0.27) * roll
  const swell = (radius: number) => radius + 0.07 * (radius - 0.27) * roll
  const sin = Math.sin(angle)
  // Ease the last whorl down onto a level sole. No part of an earlier turn comes this low.
  const heel = 1.025
  const rimY = heel + swell(outer) * sin
  const fillet = 0.07
  const floorY = rimY >= fillet ? rimY : Math.max(0, rimY + fillet) ** 2 / (4 * fillet)
  const rim = rimY < fillet ? (floorY - heel) / sin : swell(outer)
  const radius = lerp(swell(inner), rim, across)
  const x = 1.02 * (radius * Math.cos(angle) - 0.196)
  const y = 1.1 * ((1 - across) * (heel + swell(inner) * sin) + across * floorY)
  // The growing whorl pitches forward out of the plane of the eye. The cut exposes its bowed partitions; the intact flank keeps a fan of oblique growth folds.
  const pitch = 0.27 * r ** 2 - 0.4 + 0.1 * x
  const fold = (0.5 + 0.5 * Math.cos(tau * (along - 0.21 * across))) ** 2
  const cut = 0.12 + 0.12 * r - 0.13 * outer * belly
  const back = -0.11 - 0.16 * r - outer * belly * (0.31 + 0.16 * fold)
  return [x, y, pitch + lerp(cut, back, depth)]
}
