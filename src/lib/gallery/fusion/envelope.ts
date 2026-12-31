import type {RingWay} from '#src/portal_rings/index.ts'
import type {RingMoment} from '#src/portal_rings/moments.ts'
import type {Charge} from './charge.ts'
import type {FusionOutcome} from './Fusion.ts'
import type {EmberRhythm} from './intro.ts'
import type {LastSignal} from './lastSignal.ts'
import type {FusionTiming} from './timing.ts'

import {clamp, fade, lerp, smootherstep} from 'math'
import {easing} from 'math/time'

import {noneRing} from '#src/portal_rings/index.ts'
import {handover} from '#src/portal_rings/lib/ringNodes.ts'

import {sinceTurn, twistAt, whippedAt, zoomAt} from './beat.ts'
import {chargeAt, chargeEmber} from './charge.ts'
import {confluence} from './climax.ts'
import feel from './feel.ts'
import {emergence, implosion, introClock, introSeconds, ringFall, tornOpen, whirling} from './intro.ts'
import {lastSignal} from './lastSignal.ts'
import {momentRings} from './portalRings.ts'
import {strainAt} from './pull.ts'
import {clarityBetween, imageAt, surfacingShare, turnAt, turnFrom, turnStart} from './timing.ts'

/** what the portal’s disc shows: one of the images by its index, or the result */
export type PortalImage = {
  clarity: number
  index: number
  /** which turn of the images this is, counting from 0, for the sound of each new one */
  turn: number
} | {
  clarity: number
  result: true
}
/** how a fusion’s portal looks at a moment, which the portal’s uniforms, its light and its sound follow */
export type PortalEnvelope = {
  /** whether the latest shockwave is a beat’s, which leaves the rim thinner and cools from white light to the fusion’s color as it widens and dissolves in the air, 0–1 */
  beatPulse?: number
  /** seconds since the latest burst of sparks, and how bright it is */
  burst: number
  burstStrength: number
  /** Vacuum’s pulse, shared by the ember, the room and the stream it draws in */
  charge?: Charge
  /** how far the portal has died down to embers, 0–1 */
  embers: number
  /** how strongly it glows, about 1 while it brews */
  energy: number
  /** how far the rim flares up thick and white-hot on a beat, 0–1 */
  flare?: number
  /** a white blaze over the middle */
  flash: number
  image?: PortalImage
  /** how strongly it bends the view around it, 0–1 */
  lens: number
  /** how bright its light is, in candela */
  light: number
  /** seconds since the latest shockwave left the rim, and how bright it is; a moment that sends out none, drawing no ring or one as faint as nothing, leaves the one before it running */
  pulse: number
  /** how long the latest shockwave’s portal ring lives by itself, unless the next one takes over before, as a share of the ring’s own lifetime, if {@link feel} has its moment’s longer or shorter, see `RingEmission` */
  pulseLife?: number
  /** the moment of the fusion the latest shockwave belongs to, whose portal ring draws it; none for one like any other, the recoil’s and a fizzle’s pop */
  pulseMoment?: RingMoment
  /** the disc’s size at the latest shockwave’s emission, in the same units as {@link size}; the emergence’s leaves it still tearing open, so it takes the size it opens to */
  pulseSize?: number
  pulseStrength: number
  /** the current size divided by the emission size, for rings linked to the portal’s radius */
  pulseSwell?: number
  /** the way the latest shockwave runs, as {@link feel} has its moment’s, see `RingEmission`: where its body leaves from and comes to rest, along which tween and over how long; none for one like any other, which runs its own way */
  pulseWay?: RingWay
  /** how dark the shadows its light casts fall, 0–1, fully where it doesn’t say: none until they fade in as it opens (see {@link openingShadow}) and none once the climax has faded them out (see {@link climaxShadow}) */
  shadow?: number
  /** Last Signal during the vanish, in units of the delivered disc, independent of which shockwave is in flight */
  signal?: LastSignal
  /** the disc’s horizontal radius, 1 for its full size; through Last Signal, the half-width of the screen, then the beam and finally the white dot */
  size: number
  /** radians per second the vortex turns */
  spin: number
  /** how far the image and the view bent around the disc split into their colors on a beat, 0–1 */
  split?: number
  /** radians the image is turned back from upright as it whips around on its beat, see `twistAt` */
  twist?: number
  /** radians the vortex has whipped around on the beats so far, see `whippedAt` */
  whipped?: number
  /** how far the image is magnified as it surfaces on a beat, as a share */
  zoom?: number
}

/** when, as a share of the fizzle, the dying portal pops */
const fizzlePop = 0.55
/** how big the blaze the result flips out with swells the disc, as a share of its full size, from which it settles to {@link feel}’s `deliverySize` through the delivery */
const blazeSize = 1.45
/** how strongly the portal glows through the delivery once the blaze the result flips out with has died down, and what that has its light shine with, until both go out with it through the vanish */
const deliveryGlow = 0.5
/** seconds after a shockwave left the rim that the disc it leaves is taken at, a microsecond, so the moment it left on counts as begun however its seconds round, even one that changes the disc at once, like a beat’s kick, and seconds before it left that the shockwave before it is looked for at */
const leaving = 1e-6
/** seconds since the latest shockwave or burst of sparks while none came yet, longer than any lasts */
const never = 10
/** how bright the portal’s light glows while it brews, in candela */
const brewingLight = 28
/** radians per second the vortex turns while the portal brews, at first and more for every second it brews, for half a minute, as the image model takes its time; {@link feel}’s `spin` scales it */
const brewingSpin = {
  base: 1.6,
  gain: 0.04,
  upTo: 30,
}
/** the share of the fizzle over the end of which the portal’s light goes out completely */
const dimming = 0.6
/** the portal before the first beat, while the paint it opens in still gathers: nothing of it is there yet */
const unopened: Readonly<PortalEnvelope> = {
  burst: never,
  burstStrength: 0,
  embers: 0,
  energy: 0,
  flash: 0,
  image: undefined,
  lens: 0,
  light: 0,
  pulse: never,
  pulseStrength: 0,
  size: 0,
  spin: 0,
}
/** a flicker in 0–1 that jumps 25 times a second */
const flicker = (seconds: number) => {
  const step = Math.floor(seconds * 25)
  const hash = Math.sin(step * 12.9898) * 43_758.5453
  return hash - Math.floor(hash)
}

/** The portal `elapsed` seconds into a fusion showing `images` images, nothing before its first beat, which its intro, the outcome, the moment its result emerged and the moment the player broke it off shape; it has only emerged from `emergedAt` on. Sample the emission radius from the clock so seeking needs no frame history. */
export function portalEnvelope(elapsed: number, outcome: FusionOutcome | undefined, emergedAt: number | undefined, timing: FusionTiming, images: number, canceledAt?: number): PortalEnvelope & Required<Pick<PortalEnvelope, 'pulseSize' | 'pulseSwell'>> {
  const envelope = undimmed(elapsed, outcome, emergedAt, timing, images, canceledAt)
  const left = envelope.pulseMoment === 'emergence' ? introSeconds(tornOpen, timing) : elapsed - envelope.pulse + leaving
  const pulseSize = undimmed(left, outcome, emergedAt, timing, images, canceledAt).size
  // Keep the radius at emission. Only a linked ring follows the ember as it pinches shut and snaps open.
  const charge = chargeAt(elapsed, timing, canceledAt)
  if (charge) {
    envelope.charge = charge
    chargeEmber(envelope, charge)
  }
  const rising = openingShadow(elapsed)
  return {
    ...emitted(envelope),
    pulseSize,
    pulseSwell: pulseSize > 0 ? envelope.size / pulseSize : 1,
    light: outcome?.kind === 'failure' ? envelope.light * (1 - fizzleDimming(elapsed, outcome.at, timing)) : envelope.light,
    ...rising < 1 ? {shadow: (envelope.shadow ?? 1) * rising} : {},
  }
}

/** The portal brewing once its intro is over, showing the images in turn from the end of its lull until the outcome comes `until` seconds in. The intro settles into it as it ends, and the intro’s slingshot ends in it with a blaze, a big shockwave and a burst of sparks. */
export function brewing(elapsed: number, timing: FusionTiming, images: number, until = Infinity): PortalEnvelope {
  const shown = turnImage(elapsed, images, timing, until)
  const energy = 0.92 + 0.08 * Math.sin(elapsed * 3.1) + 0.05 * Math.sin(elapsed * 7.3)
  const landed = elapsed - timing.intro
  /** seconds since the latest turn of the images began, if any did */
  const surfaced = sinceTurn(elapsed, timing)
  /** the first turn of the images to begin no sooner than the outcome */
  const outcomeTurn = turnFrom(until, timing)
  // The turn the outcome falls on, or the first after it, surfaces no image: the climax consumes the satellites on it instead.
  const beatMoment: RingMoment = turnAt(elapsed, timing) >= outcomeTurn ? 'consumption' : 'brewing'
  /** seconds since the latest beat of a turn before the outcome */
  const beat = sinceTurn(elapsed, timing, until)
  // The image whips on its own beat; an image whose beat falls on the outcome or after it never surfaces, so the one before stays, which whipped on the last beat before the outcome.
  const ownBeat = turnStart(Math.min(turnAt(elapsed + timing.imageLead, timing), outcomeTurn - 1), timing)
  // The beat of every turn hits as hard as its bell and the flare of its light: the next image surfaces magnified, whipping around along with the vortex, while the rim flares up thick and white-hot and the image and the view around the disc split into their colors, each as hard as the feel has it.
  const calm: PortalEnvelope = {
    beatPulse: 1,
    burst: never,
    burstStrength: 0,
    embers: 0,
    energy,
    flare: beat < 1 ? Math.exp(-beat * 6) * feel.flare : 0,
    flash: 0,
    image: shown,
    lens: 1,
    light: turnBeat(brewingLight * energy, elapsed, timing, until),
    // A shockwave greets every image as it comes clear, and the climax consuming the satellites on the turn of the outcome.
    pulse: Math.min(surfaced, never),
    pulseMoment: beatMoment,
    pulseStrength: feel.rings[beatMoment].strength,
    // It swells a little while an image shows, so it reads.
    size: 1 + 0.03 * Math.sin(elapsed * 2.3) + 0.14 * (shown?.clarity ?? 0),
    // The vortex quickens the longer the image model takes.
    spin: (brewingSpin.base + brewingSpin.gain * Math.min(elapsed, brewingSpin.upTo)) * feel.spin,
    split: beat < 0.5 ? Math.exp(-beat * 10) * feel.split : 0,
    twist: shown ? twistAt(elapsed - ownBeat) : 0,
    whipped: whippedAt(elapsed, timing, until),
    zoom: zoomAt(beat) * feel.zoom,
  }
  if (landed < 0) {
    return calm
  }
  // The landing beat falls: the portal blazes up, swells and lurches, and a big shockwave greets it, until the first image’s comes after it, or instead of that one without a lull.
  const landing = landed <= surfaced
  const onset = Math.min(landed / 0.03, 1)
  const swell = easing.sineOut(Math.min(landed / 0.08, 1)) * Math.exp(-landed * 5)
  return {
    ...calm,
    burst: landing ? landed : calm.burst,
    burstStrength: landing ? 1.2 : 0,
    energy: energy + onset * Math.exp(-landed * 4) + 1 - onset,
    flash: 1.3 * Math.exp(-landed * 7),
    light: calm.light + 115 * Math.exp(-landed * 4.5),
    pulse: landing ? landed : calm.pulse,
    pulseStrength: landing ? feel.rings.landing.strength : calm.pulseStrength,
    beatPulse: landing ? 0 : calm.beatPulse,
    pulseMoment: landing ? 'landing' : calm.pulseMoment,
    size: calm.size * (1 + 0.38 * swell),
    spin: calm.spin + 6 * onset * Math.exp(-landed * 3),
  }
}

/**
 * Seconds after the latest shockwave left the rim that the next one takes over from it, as far as the portal can tell `elapsed` seconds into the fusion, if one does within `lasting` seconds of its leaving, so it can die away its own way before: a moment sending out none never does.
 * It can’t tell when the player will break the fusion off, whose recoil’s shockwave leaves the rim a moment after the jolt for that (see {@link handover}), nor that the result will flip out later than the climax ends, which it takes to be any moment then.
 */
export function handedOver(elapsed: number, outcome: FusionOutcome | undefined, emergedAt: number | undefined, timing: FusionTiming, images: number, canceledAt: number | undefined, lasting: number) {
  const latest = elapsed - undimmed(elapsed, outcome, emergedAt, timing, images, canceledAt).pulse
  const emerging = emergedAt ?? (outcome?.kind === 'success' ? Math.max(elapsed, outcome.at + timing.climax) : undefined)
  // The latest shockwave to leave the rim before the end of its life, and then the one before that one, until the next after it.
  let next: number | undefined
  for (let time = latest + lasting; time > elapsed;) {
    const left = time - undimmed(time, outcome, emerging, timing, images, canceledAt).pulse
    if (left <= latest + leaving) {
      break
    }
    next = left
    time = left - leaving
  }
  return next === undefined ? undefined : next - latest
}

/** How long the moment’s shockwave lives by itself, as a share of the lifetime of the portal ring drawing it: its life in the feel, or for the vanish, whose life is in seconds whichever ring draws it, as many seconds of it. */
function ringLife(moment: RingMoment) {
  const {life} = feel.rings[moment]
  return moment === 'vanish' ? life / momentRings.vanish.lifetime : life
}

/** Seconds the moment’s shockwave lives by itself, drawn by its portal ring, unless the next one takes over before. */
export const ringLasting = (moment: RingMoment) => momentRings[moment].lifetime * ringLife(moment)

/** Seconds after the result flipped out that the vanish’s shockwave has faded out by itself, which the portal stays open for, outliving the disc: as long as its life has it from when the portal starts to shrink away after its delivery; none for a vanish sending out none. */
export function vanishRingOver({delivery}: Pick<FusionTiming, 'delivery'>) {
  return silent('vanish') ? 0 : delivery + ringLasting('vanish')
}

/** The envelope with its latest shockwave running the way {@link feel} has its moment’s, and as long-lived; each moment sends its own out as bright as that has it already. */
function emitted(envelope: PortalEnvelope): PortalEnvelope {
  if (!envelope.pulseMoment) {
    return envelope
  }
  const {design: _design, life: _life, strength: _strength, ...way} = feel.rings[envelope.pulseMoment]
  const life = ringLife(envelope.pulseMoment)
  return {
    ...envelope,
    ...life === 1 ? {} : {pulseLife: life},
    pulseWay: way,
  }
}
/**
 * The portal `since` seconds after the player broke it off, at `elapsed` seconds into the fusion: it recoils at once with a blaze, a shockwave, a burst of sparks and a violent shudder while its vortex lurches and its colors char, and then flickers on half burnt out until it fizzles.
 * Breaking it off only fails it at the next turn of the images, so this is what tells the player right away.
 */
function recoiled(envelope: PortalEnvelope, elapsed: number, since: number): PortalEnvelope {
  const jolt = Math.exp(-since * 7)
  const sputter = 0.7 + 0.3 * flicker(elapsed)
  // The recoil’s shockwave and sparks until the portal’s own come after them; its shockwave leaves the rim a moment after the jolt, so the one before, which can’t have seen it coming, dies away its own way first.
  const sent = since - handover
  const shockwave = sent >= 0 && sent < envelope.pulse
  const sparks = since < envelope.burst
  return {
    ...envelope,
    burst: sparks ? since : envelope.burst,
    burstStrength: sparks ? 1 : envelope.burstStrength,
    embers: Math.max(envelope.embers, 0.3 + 0.45 * jolt),
    energy: envelope.energy * sputter + 0.9 * jolt,
    flash: Math.max(envelope.flash, 1.1 * Math.exp(-since * 10)),
    light: envelope.light * sputter + 90 * Math.exp(-since * 6),
    pulse: shockwave ? sent : envelope.pulse,
    pulseStrength: shockwave ? 1.8 : envelope.pulseStrength,
    beatPulse: shockwave ? 0 : envelope.beatPulse,
    pulseMoment: shockwave ? undefined : envelope.pulseMoment,
    size: envelope.size * (1 + 0.25 * jolt * Math.sin(since * 75)),
    spin: envelope.spin * (1 - 1.8 * jolt),
  }
}
/** How dark the shadows of the portal’s light fall `elapsed` seconds into the fusion as far as its opening has them: none until {@link feel}’s `shadowStart`, so the burst’s blaze needn’t throw the satellites dragged up to it dark and huge over the wall, then fading in over its `shadowFadeIn`, and fully from then on. */
function openingShadow(elapsed: number) {
  const since = elapsed - feel.shadowStart
  if (since < 0) {
    return 0
  }
  return feel.shadowFadeIn > 0 ? smootherstep(0, feel.shadowFadeIn, since) : 1
}
/** How dark the shadows of the portal’s light fall `since` seconds into the climax, as it draws the satellites into the light, where they would sweep ever larger over the room: fading out until {@link feel}’s `shadowEnd` over its `shadowFadeOut`, though from no sooner than the climax begins, which the portal can’t see coming, and gone from then on. */
function climaxShadow(since: number) {
  const end = feel.shadowEnd
  const from = Math.max(0, end - feel.shadowFadeOut)
  if (since >= end) {
    return 0
  }
  return since > from ? 1 - fade((since - from) / (end - from)) : 1
}
/** How far a failed portal’s light has gone out over the last {@link dimming} of the fizzle. */
function fizzleDimming(elapsed: number, failedAt: number, timing: FusionTiming) {
  const end = failedAt + timing.fizzle
  const length = timing.fizzle * dimming
  return length > 0 ? smootherstep(0, length, elapsed - end + length) : Number(elapsed >= end)
}
/**
 * The portal’s `light` keeping the beat of the turns of its images `elapsed` seconds into a fusion, of the turns that began before `until`: it flares up to {@link feel}’s `beatLight` as each begins, with its bell and its shockwave, and sags toward the next one by its `beatSag`, recovered from the sag by the share `recovered`.
 * The climax and the fizzle pass the outcome’s moment, so the last beat dies away under them instead of a new one flaring as they begin.
 * Right on a turn it is already at its peak, along with everything else that hits on the beat.
 */
function turnBeat(light: number, elapsed: number, timing: FusionTiming, until = Infinity, recovered = 0) {
  const since = sinceTurn(elapsed, timing, until)
  if (since === Infinity || timing.image <= 0) {
    return light
  }
  const settle = Math.min(0.3, timing.image / 2)
  const sag = 1 - feel.beatSag * smootherstep(settle, timing.image, since) * (1 - recovered)
  const sagged = light * sag
  const peak = Math.max(sagged, feel.beatLight)
  return lerp(sagged, peak, Math.exp(-since * 5))
}
/** The portal as long as nobody broke it off. */
function shaped(elapsed: number, outcome: FusionOutcome | undefined, emergedAt: number | undefined, timing: FusionTiming, images: number): PortalEnvelope {
  if (elapsed < 0) {
    return unopened
  }
  const brewed = elapsed < timing.intro ? opening(elapsed, timing, images) : brewing(elapsed, timing, images, outcome?.at)
  if (outcome?.kind === 'failure' && elapsed > outcome.at) {
    const progress = clamp((elapsed - outcome.at) / timing.fizzle, 0, 1)
    const fading = brewing(outcome.at, timing, images, outcome.at)
    const image = fading.image && 'index' in fading.image ? {
      ...fading.image,
      clarity: fading.image.clarity * clamp(1 - progress * 3, 0, 1),
    } : undefined
    const energy = 0.9 * (1 - progress) * (0.55 + 0.45 * flicker(elapsed))
    const popped = elapsed - outcome.at - fizzlePop * timing.fizzle
    // The shockwave in flight as it failed runs on until the pop takes over.
    const failing = shaped(outcome.at - leaving, outcome, undefined, timing, images)
    return {
      ...brewed,
      image,
      embers: smootherstep(0, 0.4, progress),
      energy,
      spin: brewingSpin.base * feel.spin * (1 - progress),
      size: (1 - smootherstep(fizzlePop, 1, progress)) * (1 + Math.sin(elapsed * 60) * 0.08 * (1 - progress)),
      ...popped < 0 ? {
        pulse: Math.min(failing.pulse + elapsed - outcome.at + leaving, never),
        pulseStrength: failing.pulseStrength,
        beatPulse: failing.beatPulse,
        pulseMoment: failing.pulseMoment,
      } : {
        pulse: popped,
        pulseStrength: 0.6,
        beatPulse: 0,
        pulseMoment: undefined,
      },
      burst: popped < 0 ? never : popped,
      burstStrength: 0.5,
      flash: 0,
      light: turnBeat(brewingLight * energy, elapsed, timing, outcome.at),
    }
  }
  if (outcome?.kind !== 'success' || elapsed <= outcome.at) {
    return brewed
  }
  const progress = clamp((elapsed - outcome.at) / timing.climax, 0, 1)
  // The image sinks away quickly, and the result surfaces in its place.
  const sinking = brewing(outcome.at, timing, images, outcome.at).image
  const image = progress < 0.12 && sinking && 'index' in sinking ? {
    ...sinking,
    clarity: sinking.clarity * (1 - progress / 0.12),
  } : {
    result: true as const,
    clarity: smootherstep(0, 0.38, progress - 0.12),
  }
  if (emergedAt === undefined) {
    const energy = 1 + 0.8 * progress ** 2
    // The confluence swells it, so the marbling reads.
    const marble = images > 1 ? confluence({progress})?.marble ?? 0 : 0
    return {
      ...withoutImage(brewed),
      image,
      energy,
      spin: brewingSpin.base * feel.spin + 6 * progress ** 2,
      // It draws in as the satellites fall into it, then swells just before it lets go.
      size: (1 - 0.18 * Math.sin(Math.PI * Math.min(progress / 0.8, 1)) + 0.2 * smootherstep(0, 0.2, progress - 0.8)) * (1 + 0.4 * marble),
      flash: 0.5 * smootherstep(0, 0.15, progress - 0.85),
      // Its light recovers from the last beat’s sag, sinks as it draws the satellites in and surges toward the blaze it lets go with.
      light: turnBeat(brewingLight * energy, elapsed, timing, outcome.at, progress) * (1 - 0.45 * Math.sin(Math.PI * Math.min(progress / 0.75, 1))) + 60 * progress ** 4,
      shadow: climaxShadow(elapsed - outcome.at),
    }
  }
  // The result is out. The blaze settles through the delivery, then Last Signal flattens the disc to a line and pinches it off. Its optional ring leaves at the start of the vanish and lives on its own clock.
  const after = Math.max(0, elapsed - emergedAt)
  const unit = lerp(feel.deliverySize, blazeSize, Math.exp(-after * 5))
  const signal = lastSignal(elapsed, emergedAt, timing, unit)
  // The room light and sparks fade smoothly, independently of the collapsing beam and the last glint.
  const glowing = signal ? (1 - signal.progress ** 2) ** 2 : 1
  /** how strongly it glows as its blaze dies down to its delivery’s, before the vanish dims it */
  const glow = lerp(deliveryGlow, 1.8, Math.exp(-after * 2.2))
  return {
    ...withoutImage(brewed),
    beatPulse: 0,
    pulseMoment: signal ? 'vanish' : 'climax',
    image: {
      result: true,
      clarity: clamp(1 - after / 0.3, 0, 1),
    },
    energy: glow * glowing,
    spin: 7.6 * Math.exp(-after * 1.5),
    signal,
    size: signal?.size ?? unit,
    lens: signal?.lens ?? brewed.lens,
    flash: signal ? 0 : 0.9 * Math.exp(-after * 6),
    pulse: signal ? Math.max(0, after - timing.delivery) : after,
    pulseStrength: signal ? feel.rings.vanish.strength : feel.rings.climax.strength,
    burst: after,
    burstStrength: 1,
    light: (brewingLight * glow + 130 * Math.exp(-after * 3.5)) * glowing,
    shadow: climaxShadow(elapsed - outcome.at),
  }
}
/**
 * The portal `elapsed` seconds into a fusion before applying the fizzle’s final dimming: shaped, and recoiled from the moment the player broke it off; it has only emerged from `emergedAt` on, so it can tell how it was before.
 * Its latest shockwave is the latest one sent out at all: a moment that sends out none, drawing no ring or one as faint as nothing, leaves the one before running, as the portal draws only one at a time.
 */
function undimmed(elapsed: number, outcome: FusionOutcome | undefined, emergedAt: number | undefined, timing: FusionTiming, images: number, canceledAt?: number): PortalEnvelope {
  const at = (time: number) => {
    const shapedEnvelope = shaped(time, outcome, emergedAt !== undefined && time >= emergedAt ? emergedAt : undefined, timing, images)
    return canceledAt === undefined || time < canceledAt ? shapedEnvelope : recoiled(shapedEnvelope, time, time - canceledAt)
  }
  const envelope = at(elapsed)
  let sent = envelope
  /** seconds into the fusion that the shockwave `sent` left the rim */
  let left = elapsed - envelope.pulse
  while (sent.pulseMoment && sent.pulse < never && silent(sent.pulseMoment)) {
    sent = at(left - leaving)
    left -= leaving + sent.pulse
  }
  return sent === envelope ? envelope : {
    ...envelope,
    beatPulse: sent.beatPulse,
    pulse: Math.min(elapsed - left, never),
    pulseMoment: sent.pulseMoment,
    pulseStrength: sent.pulse < never ? sent.pulseStrength : 0,
  }
}
/** Whether the moment sends out no shockwave: it draws no portal ring, or one as faint as nothing. */
function silent(moment: RingMoment) {
  return momentRings[moment] === noneRing || feel.rings[moment].strength <= 0
}
/** The envelope without how its image is magnified on a beat, for another image. */
function withoutImage({zoom: _zoom, ...envelope}: PortalEnvelope): PortalEnvelope {
  return envelope
}
/**
 * The image the portal shows `elapsed` seconds into a fusion showing `images` images while it brews, and how clearly: it is stirred out of the vortex front-loaded, starting the timing’s `imageLead` ahead of its beat, so it is coming clear as the beat hits, and sinks back into it evenly over the timing’s `imageFadeout`, gone the timing’s `imageGap` before the next one starts to surface.
 * Turns too short for both leave it to sink away before it has come fully clear.
 * An image whose beat falls on the outcome `until` seconds in or after it never surfaces: the one before stays sunk away.
 */
function turnImage(elapsed: number, images: number, timing: FusionTiming, until = Infinity): PortalImage | undefined {
  const ahead = elapsed + timing.imageLead
  const image = imageAt(ahead, images, timing)
  if (!image) {
    return
  }
  const turn = turnAt(ahead, timing)
  const beat = turnStart(turn, timing)
  if (turn >= turnFrom(until, timing)) {
    const before = imageAt(beat - timing.image / 2, images, timing)
    return before && {
      ...before,
      clarity: 0,
    }
  }
  /** seconds since it started to surface, none a rounding error before its turn begins */
  const since = Math.max(0, ahead - beat)
  const progress = since / timing.image
  const surfaced = progress >= surfacingShare ? 1 : 1 - (1 - progress / surfacingShare) ** 4
  /** seconds after it started to surface that it has sunk away */
  const gone = timing.image - timing.imageGap
  const sinking = timing.imageFadeout > 0 ? clamp((gone - since) / timing.imageFadeout, 0, 1) : Number(since < gone)
  return {
    ...image,
    clarity: Math.min(surfaced, sinking),
  }
}
/** the ember’s size once the motes are in and once every ingredient’s beat has grown it a step, and the portal’s once the ignition did */
const growth = [0.32, 0.75, 1] as const
const easeOutBack = (t: number) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2
/** The portal during the intro (see `intro.ts`): a dark singularity tearing open and feeding on the view, bursting into an ember that the motes kindle and that beats into the portal, which spins up as it whirls the satellites around and draws in the room, settling into {@link brewing} by its end. */
function opening(elapsed: number, timing: FusionTiming, images: number): PortalEnvelope {
  const t = introClock(elapsed, timing)
  if (t < implosion) {
    // A dark ball with a burning rim, which tears open at once, grows as it feeds and collapses to a point right before it bursts.
    const feeding = t / implosion
    const collapse = 1 - 0.85 * smootherstep(0, 0.15, t - implosion + 0.15)
    /** how long since the emergence’s shockwave left it as it tears open */
    const emerged = t - emergence
    return {
      burst: never,
      burstStrength: 0,
      embers: 0,
      energy: 0.45 + 0.3 * feeding,
      flash: 0.5 * Math.exp(-t * 12),
      image: undefined,
      lens: 0,
      // It swallows its own light as it collapses, so the burst flares out of the dark.
      light: (4 + 8 * feeding) * collapse,
      // Its shockwave ages in seconds, however long the intro is stretched, like the ember’s.
      pulse: emerged < 0 ? never : introSeconds(emerged, timing),
      pulseMoment: emerged < 0 ? undefined : 'emergence',
      pulseStrength: emerged < 0 ? 0 : feel.rings.emergence.strength,
      size: (0.14 + 0.2 * feeding ** 2) * smootherstep(0, tornOpen, t) * collapse,
      spin: 3 + 10 * feeding ** 2,
    }
  }
  const {beats, dub, gathering, ignition, landing, release, turns} = timing.rhythm
  const ingredients = turns.length
  const burst = t - implosion
  const kindled = smootherstep(gathering[0], gathering[1], t)
  // The burst pops it wide before it shrinks to an ember, which grows as the motes stream in and a step with every beat, the last step to the portal’s full size.
  let size = lerp(0.12, growth[0], kindled) + 0.5 * easeOutBack(clamp(burst / 0.12, 0, 1)) * Math.exp(-burst * 6)
  let kick = 0
  let since = burst
  let latest = -1
  for (const [index, beat] of beats.entries()) {
    const after = t - beat
    if (after < 0) {
      continue
    }
    const step = index < ingredients ? (growth[1] - growth[0]) / ingredients : growth[2] - growth[1]
    size += step * smootherstep(0, 0.25, after)
    // Lub, dub.
    kick += 0.22 * Math.exp(-after * 9) + (after >= dub ? 0.12 * Math.exp(-(after - dub) * 9) : 0)
    since = after
    latest = index
  }
  const ignited = latest === beats.length - 1 ? since : undefined
  const image = introImage(t, images, turns)
  const energy = 0.55 + 0.4 * kindled + 1.4 * Math.exp(-burst * 5) + (latest >= 0 ? 0.7 * Math.exp(-since * 5) : 0) + (ignited === undefined ? 0 : 1.2 * Math.exp(-ignited * 3))
  // The burst’s shockwave sees the ember emerge to inhale the light, each ingredient’s beat introduces it with one of its own, and the ignition’s catches them in the whirl.
  let pulseMoment: RingMoment = 'inhalation'
  if (latest >= 0) {
    pulseMoment = ignited === undefined ? 'introduction' : 'catch'
  }
  const own: PortalEnvelope = {
    burst: ignited ?? burst,
    burstStrength: ignited === undefined ? 1 : 0.9,
    embers: 0,
    energy,
    // The ignition only kindles the slingshot, which builds to a blaze of its own.
    flash: 0.6 * Math.exp(-burst * 8) + (ignited === undefined ? 0 : 0.28 * Math.exp(-ignited * 8)),
    image,
    // The ember bends the view once the room has stopped wobbling.
    lens: (0.4 * kindled + 0.6 * smootherstep(0, 0.6, t - ignition + 0.3)) * smootherstep(0, 0.4, t - implosion - 0.75),
    light: brewingLight * energy * Math.min(1, size + 0.2) + 90 * Math.exp(-burst * 5) + (ignited === undefined ? 0 : 35 * Math.exp(-ignited * 5)),
    // Its shockwave ages in seconds, however long the intro is stretched, like any other, so the moment it left lies that many seconds back.
    pulse: introSeconds(since, timing),
    pulseMoment,
    pulseStrength: feel.rings[pulseMoment].strength,
    size: size + kick + 0.12 * (image?.clarity ?? 0),
    spin: 1.2 + 1.2 * kindled + 4 * Math.exp(-burst * 2) + (ignited === undefined ? 0 : 3 * Math.exp(-ignited * 2)),
  }
  // It settles into the brewing portal over its last half second.
  const weight = smootherstep(0, 0.55, t - landing + 0.55)
  let settled = own
  if (weight > 0) {
    const brewed = brewing(elapsed, timing, images)
    const mix = (a: number, b: number) => lerp(a, b, weight)
    settled = {
      ...own,
      energy: mix(own.energy, brewed.energy),
      flash: mix(own.flash, brewed.flash),
      lens: mix(own.lens, brewed.lens),
      light: mix(own.light, brewed.light),
      size: mix(own.size, brewed.size),
      spin: mix(own.spin, brewed.spin),
    }
  }
  if (t <= ignition) {
    return settled
  }
  // It strains to turn the satellites, drawn together and turning ahead of them, spins up with the whirl, flares at full speed and pulls the room inward.
  const strained = strainAt(t - ignition)
  const speed = whirling(t, timing.rhythm)
  const fall = ringFall(t, timing.rhythm)
  const peaked = t - release
  return {
    ...settled,
    energy: settled.energy + 0.5 * speed + 0.25 * strained + fall,
    flash: settled.flash + (peaked < 0 ? 0 : 0.35 * Math.exp(-peaked * 25)),
    light: settled.light + 25 * speed + 12 * strained + 30 * fall,
    size: settled.size * (1 - 0.08 * speed - 0.05 * strained - 0.15 * Math.sin(Math.PI * fall)),
    spin: settled.spin + 12 * speed + 6 * strained + 6 * Math.sin(Math.PI * fall),
  }
}
/** The ingredient whose satellite the ember yanks in `t` seconds into the choreography, as its turn of the surfacing motif. */
function introImage(t: number, images: number, turns: EmberRhythm['turns']): PortalImage | undefined {
  for (const [index, [from, to]] of turns.entries()) {
    if (index < images && t >= from && t < to) {
      return {
        index,
        turn: index,
        clarity: clarityBetween(t, from, to),
      }
    }
  }
}
