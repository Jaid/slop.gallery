import type RealityWarp from './RealityWarp.ts'
import type {FusionTiming} from './timing.ts'

import {clamp, remapClamp, smootherstep, smoothstep} from 'math'
import {easing} from 'math/time'

import feel from './feel.ts'
import {bowAt, gathering, givingWay, speedAt, strainAt, turnedAt, turnedInAll} from './pull.ts'

/**
 * How a fusion opens from its first beat on, once and never looped, over its first {@link FusionTiming.intro} seconds. Its moments are choreographed in seconds at a pulse of 1.5 s and stretch with the timing’s.
 *
 * Before that beat, paint has peeled off the work and circled in front of it until the portal had loaded, see `Pigment.ts`. Contracting into a small ball, it hits the beat.
 * A singularity tears open in that ball with a shockwave and sucks at everything around it: a wide stretch of the room bends toward it, twisting like water down a drain and darkening, while the work is torn from its wall and what was thrown into it is dragged along. Full, it collapses and bursts, the room snaps back like jelly and the burst knocks everything loose into the air.
 * The light it flung out streams back in and kindles an ember, which beats like a heart: each beat yanks an ingredient into place beside the ember, the work first, each surfacing in the ember as it arrives, and a last beat ignites the ember into the portal and sets them circling it.
 * At that, the portal lashes a tether out to each. It turns first and drags its end of them ahead, so they bow before they pull the ingredients along (see `pull.ts`), and whirls them around itself like a hammer thrower, ever faster and a little pulled in, as the room swirls along. At full speed they swing out on them, drawn ever tighter, until the shockwave of the landing snaps the tethers in the middle. The portal sucks its halves back in. The ingredients coast an extra lap through the landing, kicked out along their tangents, and ease back toward their orbits, each trailing its limp half until that has dissolved (see `SnappedTether`). Their trails follow them all the way there and leave the way they flew hanging in the air (see `trails/Trace.ts`).
 *
 * The singularity takes one pulse, then the ember inhales for one pulse or, for an odd number of ingredients, one and a half. Only then does it introduce each ingredient for half a pulse. That puts the ignition on a whole pulse and the landing one pulse later.
 *
 * The portal’s envelope, the satellites’ orbit and the fusion’s sound play their parts of it; this module holds its moments and drives the warp, the inhalation, the tethers and the trails.
 */
export const pulse = 1.5
/** when the singularity sends out the shockwave of the portal’s emergence: while it is still tearing open, so the two open up together */
export const emergence = 0.05
/** when the singularity has torn open as wide as it opens at once, after which it only grows as slowly as it feeds until it collapses */
export const tornOpen = 0.15
/** when the singularity, full, collapses and bursts: on the first pulse */
export const implosion = pulse
/** when the pull tears each satellite loose and drags it in, in the order of their ingredients */
export const drags = [0.2, 0.35, 0.5, 0.65] as const
/** how much of its way to the singularity the pull drags a satellite before the burst */
export const dragged = 0.62
/** how long after its beat the ember yanks its satellite in */
export const yank = 0.1
/** how long a tether takes to lash out to its satellite */
export const lunge = 0.08
/** time between the whirl’s full speed and the landing beat */
const fallTime = pulse - gathering
/** how long the room wobbles like jelly after the burst */
const wobble = 1.35

/** the ember’s heartbeat for a number of ingredients */
export type EmberRhythm = {
  /** when the ember beats: once for each ingredient, yanking it in, and a last time igniting the portal */
  beats: ReadonlyArray<number>
  /** how long after each beat its second, softer thump follows */
  dub: number
  /** The motes stream back in through the inhalation, up to the first introduction. */
  gathering: readonly [number, number]
  /** when the ember’s last beat ignites the portal and the whirl begins */
  ignition: number
  /** when the landing shockwave hits, ending the intro */
  landing: number
  /** when the whirl is at full speed: the room falls toward the landing, while the tethers still hold */
  release: number
  /** when each ingredient shows in the ember, from its beat, whose bell rings with the beat, to the next */
  turns: ReadonlyArray<readonly [number, number]>
}
/** The inhalation takes the spare half pulse, never the introductions, so each ingredient gets equally long. */
export function emberRhythm(ingredients: number): EmberRhythm {
  const step = pulse / 2
  const inhalation = pulse + ingredients % 2 * step
  const first = implosion + inhalation
  const beats = Array.from({length: ingredients + 1}, (_, index) => first + index * step)
  const ignition = beats[ingredients]
  const landing = ignition + pulse
  return {
    beats,
    dub: 0.2,
    gathering: [implosion + 0.05, first],
    ignition,
    landing,
    release: landing - fallTime,
    turns: beats.slice(0, -1).map((beat, index) => [beat, beats[index + 1]] as const),
  }
}

/** when the portal lashes a tether out to satellite `index`, the work’s first, as the last beat ignites it */
export function grab(index: number, {ignition}: EmberRhythm) {
  return ignition + 0.03 * index
}

/** how many extra laps the whirl adds to the orbit */
export const laps = 2
/** how fast the whirl peaks, in radians per second of the choreography, so that it adds exactly its {@link laps} by the time the satellites have slowed back to the orbit’s speed as the intro ends */
const whirlPeak = laps * 2 * Math.PI / (turnedInAll + fallTime / 2)
/** how long the room ripples on after landing, in seconds of the choreography */
const aftershock = 0.9
/** how far the view bends around the singularity, in meters */
export const warpReach = 4.6

/** seconds into the choreography, `elapsed` real seconds into the fusion */
export function introClock(elapsed: number, {intro, rhythm}: FusionTiming) {
  return elapsed / (intro / rhythm.landing)
}

/** real seconds into the fusion of a moment `seconds` into the choreography */
export function introSeconds(seconds: number, {intro, rhythm}: FusionTiming) {
  return seconds * (intro / rhythm.landing)
}

/** when the pull of the tethers sets the satellites off, until which they only strain against it */
export function setsOff({ignition}: EmberRhythm) {
  return ignition + givingWay
}

/** radians the whirl has added to the orbit `t` seconds into the choreography: none until they {@link setsOff}, then speeding up as the tethers pull until the release, coasting back to the orbit’s speed after it, exactly its {@link laps} in all */
export function whirled(t: number, {ignition, release}: EmberRhythm) {
  let turned = turnedAt(clamp(t - ignition, 0, gathering))
  if (t > release) {
    const coast = clamp((t - release) / fallTime, 0, 1)
    turned += fallTime * (coast - (coast ** 6 - 3 * coast ** 5 + 2.5 * coast ** 4))
  }
  return whirlPeak * turned
}

/** how fast the whirl turns `t` seconds into the choreography, as a share of its peak */
export function whirling(t: number, {ignition, release}: EmberRhythm) {
  return t <= release ? speedAt(clamp(t - ignition, 0, gathering)) : 1 - smootherstep(0, fallTime, t - release)
}

/** radians per second the whirl adds to the orbit `elapsed` seconds into the fusion */
export function whirlRate(elapsed: number, timing: FusionTiming) {
  return whirlPeak * whirling(introClock(elapsed, timing), timing.rhythm) * timing.rhythm.landing / timing.intro
}

/** how far the room’s pull toward the landing beat has advanced `t` seconds into the choreography, from 0 until the release to 1 as the intro ends */
export function ringFall(t: number, {release}: EmberRhythm) {
  return smootherstep(0, fallTime, t - release)
}

/** From the burst to the first introduction, with the extra half pulse for three ingredients. */
export function inhalationProgress(elapsed: number, timing: FusionTiming) {
  const start = introSeconds(implosion, timing)
  return (elapsed - start) / (introSeconds(timing.rhythm.beats[0], timing) - start)
}

/** How the room bends `t` seconds into the choreography, from the ignition to the landing beat: it swirls with the whirl and pulls inward as that falls toward the landing. A trail’s mark of the whirl keeps the bend of the instant it is laid, independent of the later recoil. */
export function whirlWarp(t: number, rhythm: EmberRhythm) {
  const speed = whirling(t, rhythm)
  return {
    twist: 1.5 * speed,
    pull: 0.3 * speed + 0.6 * ringFall(t, rhythm),
    reach: warpReach,
  }
}

/** Drives the warp `elapsed` seconds into the fusion, showing it only while it plays. */
export function warpIntro(warp: RealityWarp, elapsed: number, timing: FusionTiming) {
  const t = introClock(elapsed, timing)
  const {ignition, landing} = timing.rhythm
  warp.visible = t >= 0 && t < implosion + wobble || t > ignition && t < landing + aftershock
  if (warp.visible) {
    const {chroma, darkness, front, pull, reach, ripple, twist} = warp.uniforms
    reach.value = warpReach
    if (t < implosion) {
      // The pull grows ever faster and shudders; the view twists and darkens toward the middle.
      const grip = remapClamp(t, 0.04, implosion, 0, 1)
      pull.value = 2.7 * grip ** 1.6 + 0.09 * Math.sin(t * 61) * grip
      twist.value = 2.6 * grip ** 2
      darkness.value = 0.92 * grip ** 1.4
      chroma.value = 0.06 * grip
      ripple.value = 0
      front.value = 0
    } else if (t < implosion + wobble) {
      // The room snaps back, overshoots and wobbles like jelly, while a ripple runs out over it.
      const after = t - implosion
      pull.value = -0.85 * Math.exp(-after * 4.2) * Math.cos(after * 15)
      twist.value = 2.6 * Math.exp(-after * 9) * Math.cos(after * 11)
      darkness.value = 0.92 * Math.exp(-after * 30)
      chroma.value = 0.09 * Math.exp(-after * 3)
      ripple.value = 0.07 * Math.exp(-after * 2)
      front.value = after * 1.3
    } else if (t < landing) {
      // The room swirls with the whirl and pulls inward as the ingredients break free.
      const speed = whirling(t, timing.rhythm)
      const fall = ringFall(t, timing.rhythm)
      const bend = whirlWarp(t, timing.rhythm)
      twist.value = bend.twist
      pull.value = bend.pull
      darkness.value = 0.25 * speed + 0.35 * fall
      chroma.value = 0.05 * speed + 0.05 * fall
      ripple.value = 0
      front.value = 0
    } else {
      // On landing: the room jolts and ripples out from it.
      const landed = t - landing
      twist.value = 0
      pull.value = 0.6 * Math.exp(-landed * 30) - 0.4 * Math.exp(-landed * 5) * Math.sin(landed * 14 + 0.2)
      darkness.value = 0.35 * Math.exp(-landed * 30)
      chroma.value = 0.1 * Math.exp(-landed * 3.5)
      ripple.value = 0.11 * Math.exp(-landed * 2.2) * (1 - smootherstep(0.6, aftershock, landed))
      front.value = landed * 1.8
    }
  }
}

/**
 * How the tether of satellite `index` holds it `elapsed` seconds into the fusion, or nothing before it lashes out and once the landing beat has snapped it: it lashes out from the portal in an arc, grips the satellite with a flash of its knot, bows ahead whenever it pulls it along and holds on while it whirls it, ever brighter and, at full speed, ever tighter.
 * `reach` is how far out toward the satellite its knot is, from 0 at the portal’s middle, and `flow` how far the beads have run, in radians of their pattern. `bow` is how far it bows ahead, as a share of its length, and `wave` how far the ringing swings its halves to either side, in meters.
 */
export function introTether(index: number, elapsed: number, timing: FusionTiming) {
  const t = introClock(elapsed, timing)
  const {rhythm} = timing
  const grabbed = t - grab(index, rhythm)
  if (grabbed < 0 || elapsed >= timing.intro) {
    return
  }
  const since = t - rhythm.ignition
  const speed = speedAt(clamp(since, 0, gathering))
  const held = strainAt(since)
  const out = clamp(grabbed / lunge, 0, 1)
  /** how much tighter it is drawn since full speed, until it snaps */
  const tension = smoothstep(rhythm.release - 0.12, rhythm.landing, t)
  /** seconds since it caught on and since it sprang straight, once it did */
  const caught = grabbed - lunge
  const straight = since - feel.straightAfter
  const after = (seconds: number, decay: number) => (seconds < 0 ? 0 : Math.exp(-seconds * decay))
  return {
    bow: 0.24 * (1 - out) + bowAt(since) * (1 - 0.15 * tension),
    flow: 9 * (grabbed + 2 * grabbed ** 2),
    glow: 1 + 1.6 * Math.exp(-grabbed * 16) + 0.9 * speed + 0.6 * held + 0.4 * after(straight, 14) + 0.9 * tension,
    knot: 0.8 + 0.6 * speed + 0.5 * held + 1.2 * after(caught, 18),
    reach: easing.cubicOut(out),
    slack: out < 1 ? 1 : 0.06 + 0.5 * after(caught, 16) + 0.12 * after(straight, 9),
    // It thrums as it is drawn tight and rests right as it snaps.
    wave: 0.05 * after(caught, 11) * Math.sin(caught * 62) + 0.035 * after(straight, 7) * Math.sin(straight * 47) + 0.02 * tension * Math.sin((rhythm.landing - t) * 128),
    width: 0.6 + 0.2 * speed + 0.18 * held - 0.14 * tension,
  }
}
