import type {WarpState} from './climax.ts'
import type {FusionTiming} from './timing.ts'

import {clamp, fade} from 'math'

import {portalRadius} from './portalFrame.ts'
import {firstTurn} from './timing.ts'

/** how far around the portal a beat bends the room, in meters */
export const beatReach = 2.6
/** how fast a shockwave runs out from the rim of the portal’s disc, in radii of the disc per second */
export const shockwaveSpeed = 3.4
/** seconds over which a beat’s shockwave cools from white light to the fusion’s color */
export const coolingLength = 0.35
/** how wide a beat’s shockwave leaves the rim, as a share of how wide any other is */
export const dissolveStart = 0.7
/** how fast a beat’s shockwave widens as it runs out, in how wide any other is per second; it dies away 0.65 s after it left the rim, about 5× as wide */
export const dissolveGrowth = 6.5

/** seconds after a beat over which the swirl and the surfacing image whip their whole turn ahead; any faster, and the vortex’s three arms would turn over half their spacing between two frames at 30 fps and seem to turn back */
const twistLength = 0.7
/** seconds after a beat over which the next image cools from white-hot and settles from magnified */
const settleLength = 0.35
/** seconds after a beat over which the ripple of bent space runs out, fading over the last third of them */
const rippleLength = 0.9
const easeOutBack = (t: number) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2

/** Seconds since the latest turn of the images that began before `until`, `elapsed` seconds into a fusion, or Infinity before the first; the climax or the fizzle starts at `until`, and a turn falling on it has no beat of its own. */
export function sinceTurn(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'>, until = Infinity) {
  const first = firstTurn(timing)
  if (elapsed < first || first >= until) {
    return Infinity
  }
  if (timing.image <= 0) {
    return elapsed - first
  }
  // Right on a turn, it has just begun, unless it falls on `until`.
  const turn = elapsed < until ? Math.floor((elapsed - first) / timing.image) : Math.ceil((until - first) / timing.image) - 1
  return elapsed - first - turn * timing.image
}

/** Radians the swirl and the surfacing image have whipped ahead `since` seconds after a beat: a whole turn, fastest right on the beat at about 27 rad/s, so once it is done they are where they would be without it. */
export function twistAt(since: number) {
  if (since >= twistLength) {
    return 0
  }
  return Math.PI * 2 * (1 - (1 - since / twistLength) ** 3)
}

/** How white-hot the next image is `since` seconds after a beat, 0–1. */
export function burnAt(since: number) {
  return since < settleLength * 2 ? Math.exp(-since * 5) * (1 - fade(clamp(since / settleLength - 1, 0, 1))) : 0
}

/** How far the next image is magnified `since` seconds after a beat, as a share: 0.35 on the beat, slightly below 0 as it overshoots, 0 once it has settled. */
export function zoomAt(since: number) {
  return since < settleLength ? 0.35 * (1 - easeOutBack(since / settleLength)) : 0
}

/**
 * How the room around the portal is bent `elapsed` seconds into a fusion of the beats before `until`, as the warp’s uniforms: a ring of bent space runs out from the portal after each beat, riding the shockwave of a disc `radius` meters wide, pushing the view out and twisting it a little and splitting it into its colors, about a third of the result’s rebound. Nothing while it bends nothing.
 */
export function turnWarp(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'>, until = Infinity, radius = portalRadius): WarpState | undefined {
  const since = sinceTurn(elapsed, timing, until)
  if (since >= rippleLength) {
    return
  }
  const quaking = 1 - fade(clamp((since - rippleLength * 2 / 3) / (rippleLength / 3), 0, 1))
  return {
    chroma: 0.05 * Math.exp(-since * 5) * quaking,
    darkness: 0,
    front: radius * (1 + since * shockwaveSpeed) / beatReach,
    pull: -0.19 * Math.exp(-since * 6) * Math.cos(since * 14) * quaking,
    ripple: 0.075 * Math.exp(-since * 3) * quaking,
    twist: -0.375 * Math.exp(-since * 7) * Math.cos(since * 9) * quaking,
  }
}
