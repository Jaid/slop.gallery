import type {WarpState} from './climax.ts'
import type {FusionTiming} from './timing.ts'

import {clamp, smootherstep} from 'math'
import {easing} from 'math/time'

import feel from './feel.ts'
import {portalRadius} from './portalFrame.ts'
import {momentRings} from './portalRings.ts'
import {firstTurn, turnAt, turnFrom, turnStart} from './timing.ts'

/** how far around the portal a beat bends the room, in meters */
export const beatReach = 2.6
/** seconds over which a beat’s shockwave cools from white light to the fusion’s color */
export const coolingLength = 0.35
/** how wide a beat’s shockwave leaves the rim, as a share of how wide any other is */
export const dissolveStart = 0.7
/** how fast a beat’s shockwave widens as it runs out, in how wide any other is per second; it dies away 0.65 s after it left the rim, about 5× as wide */
export const dissolveGrowth = 6.5

/** seconds after a beat over which the swirl and the surfacing image whip around, {@link feel}’s `whip`; any faster for a whole turn, and the vortex’s three arms would turn over half their spacing between two frames at 30 fps and seem to turn back */
const twistLength = 0.7
/** seconds after a beat over which the next image settles from magnified */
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
  // Right on a turn, it has just begun, unless it falls on `until`, also a rounding error off it.
  const turn = Math.min(turnAt(elapsed, timing), turnFrom(until, timing) - 1)
  return turn < 0 ? Infinity : Math.max(0, elapsed - turnStart(turn, timing))
}

/** how far through its whip a beat is `since` seconds after it, 0–1: fastest right on the beat, at about 27 rad/s for a whole turn */
const whipping = (since: number) => easing.cubicOut(clamp(since / twistLength, 0, 1))

/** Radians a new image is turned back from upright `since` seconds after its beat, as it whips `whip` radians around: turned back by all of it until its beat, even while it surfaces ahead of it, and upright once the whip is done, however far it turns. */
export function twistAt(since: number, whip = feel.whip) {
  return -whip * (1 - whipping(since))
}

/** Radians the vortex has whipped around `elapsed` seconds into a fusion, `whip` on each beat of a turn that began before `until`, along with the images: it keeps every whip, so it never jumps back. */
export function whippedAt(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'>, until = Infinity, whip = feel.whip) {
  const since = sinceTurn(elapsed, timing, until)
  if (since === Infinity) {
    return 0
  }
  const beats = timing.image > 0 ? Math.round((elapsed - since - firstTurn(timing)) / timing.image) : 0
  return whip * (beats + whipping(since))
}

/** How far the next image is magnified `since` seconds after a beat, as a share: 0.35 on the beat, slightly below 0 as it overshoots, 0 once it has settled. */
export function zoomAt(since: number) {
  return since < settleLength ? 0.35 * (1 - easeOutBack(since / settleLength)) : 0
}

/**
 * How the room around the portal is bent `elapsed` seconds into a fusion of the beats before `until`, as the warp’s uniforms: a ring of bent space runs out from the portal after each beat, riding the beat’s shockwave wherever its body is, out of the disc it left, `radius` meters in radius as it was the moment it left and `swell` times as big now, along the way {@link feel} has the brewing’s run, whichever its curve and however long it takes, pushing the view out and twisting it a little and splitting it into its colors, about a third of the result’s rebound at its `beatWarp` of 1. Nothing while it bends nothing.
 */
export function turnWarp(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'>, until = Infinity, radius = portalRadius, swell = 1): WarpState | undefined {
  const since = sinceTurn(elapsed, timing, until)
  if (since >= rippleLength) {
    return
  }
  const quaking = (1 - smootherstep(0, rippleLength / 3, since - rippleLength * 2 / 3)) * feel.beatWarp
  const {body} = momentRings.brewing.travel(since, feel.rings.brewing, swell)
  return {
    chroma: 0.05 * Math.exp(-since * 5) * quaking,
    darkness: 0,
    front: radius * body / beatReach,
    pull: -0.19 * Math.exp(-since * 6) * Math.cos(since * 14) * quaking,
    ripple: 0.075 * Math.exp(-since * 3) * quaking,
    twist: -0.375 * Math.exp(-since * 7) * Math.cos(since * 9) * quaking,
  }
}
