import {clamp} from 'math'

/** how long the parts of a fusion take, in seconds */
export type FusionTiming = {
  /** The portal closes after the result flipped out of it. */
  afterglow: number
  /** The work and what was thrown into it spiral into the portal before the result flips out. */
  climax: number
  /** A failed fusion hands the work back to its wall and spits out what was thrown into it. */
  fizzle: number
  /** After the lull, each of the images surfaces in the portal for this long, one after another, over and over until the outcome is in. */
  image: number
  /** Each of those images takes this long to sink back into the swirl, until the gap before the next one. */
  imageFadeout: number
  /** The portal shows no image for this long between one sinking away and the next starting to surface. */
  imageGap: number
  /** Each of those images starts to surface this long before its beat, so it has just come clear as the beat hits. */
  imageLead: number
  /** The ceremony opens with this, once and never looped: the portal forms, takes hold of every ingredient and shows each image once, until they orbit it. */
  intro: number
  /** After the intro, the portal brews this long without an image while the ring of silk’s landing dies away, before the images start taking turns, so the first one’s bell doesn’t drown in it. */
  lull: number
  /** A result never shows before this, however fast the image model answers; a failure, from the model or the player breaking the fusion off, only waits for the intro. */
  minimum: number
}

/** how many turns of the images every fusion shows after its lull before its result may show */
export const minimumTurns = 4
/** the tempo the whole fusion keeps, in beats per minute */
export const fusionTempo = 90
/** the pulse the whole fusion keeps, two beats of its tempo, in seconds: the intro’s burst, ignition and landing, every turn of the images and the result flipping out after the climax fall on it */
export const fusionPulse = 2 * 60 / fusionTempo
const introDuration = 3 * fusionPulse
const lullDuration = fusionPulse
/** the share of an image’s turn it takes to surface from the swirl, and for the intro’s images also to sink back into it */
export const surfacingShare = 0.24
/** seconds two moments of a fusion may lie apart and still be one, like a turn of the images and the outcome falling on it: a pulse that is no binary fraction, like 4/3 s, adds up to a rounding error off its multiples */
const sameMoment = 1e-9

/** Every part that ends on a peak of its sound lasts whole pulses, so the burst falls on 1.33 s, the landing on 4 s, the bells on 5.33–9.33 s and the result flips out on 12 s. */
export const fusionTiming: FusionTiming = {
  intro: introDuration,
  lull: lullDuration,
  image: fusionPulse,
  imageLead: 0.1,
  imageFadeout: 0.67,
  imageGap: 0,
  minimum: introDuration + lullDuration + minimumTurns * fusionPulse,
  climax: fusionPulse,
  afterglow: 1.6,
  fizzle: 1,
}

/** how many turns of the images the intro may show, one for each ingredient, at most four, which the turns after it count on from */
export const introTurns = 4
/** Seconds into a fusion of the beat of the image the brewing portal shows `elapsed` seconds in, which it starts to surface `imageLead` ahead of. */
export function imageBeat(elapsed: number, timing: Pick<FusionTiming, 'image' | 'imageLead' | 'intro' | 'lull'> = fusionTiming) {
  return turnStart(turnAt(elapsed + timing.imageLead, timing), timing)
}

/** How clearly an image whose turn lasts from `from` to `to` seconds shows `elapsed` seconds in, from 0, lost in the swirl, to 1. */
export function clarityBetween(elapsed: number, from: number, to: number) {
  const progress = (elapsed - from) / (to - from)
  if (progress < 0 || progress > 1) {
    return 0
  }
  return Math.min(clamp(progress / surfacingShare, 0, 1), clamp((1 - progress) / surfacingShare, 0, 1))
}

/** seconds into a fusion that the images start taking turns, once the intro and the lull are over */
export function firstTurn({intro, lull}: Pick<FusionTiming, 'intro' | 'lull'> = fusionTiming) {
  return intro + lull
}

/** Seconds into a fusion that the next turn of the images begins, `elapsed` seconds in, the end of the intro while it plays and right away during the lull: the beat of the loop on which a fusion the player broke off fizzles. */
export function nextTurn(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'> = fusionTiming) {
  if (elapsed <= firstTurn(timing) || timing.image <= 0) {
    return Math.max(elapsed, timing.intro)
  }
  return turnStart(turnFrom(elapsed, timing), timing)
}

/** The turn of the images under way `elapsed` seconds into a fusion, counting from 0 for the first after the lull, negative before it: one is under way from the moment it begins, also from a rounding error before. */
export function turnAt(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'> = fusionTiming) {
  return Math.floor(turnsIn(elapsed - firstTurn(timing), timing.image))
}

/** The first turn of the images to begin no sooner than `elapsed` seconds into a fusion, counting like {@link turnAt}: the one beginning right then, also a rounding error before or after, or the next. */
export function turnFrom(elapsed: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'> = fusionTiming) {
  return Math.ceil(turnsIn(elapsed - firstTurn(timing), timing.image))
}

/** Seconds into a fusion that turn `turn` of the images begins, counting like {@link turnAt}. */
export function turnStart(turn: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'> = fusionTiming) {
  return firstTurn(timing) + turn * timing.image
}

/** The image the portal shows `elapsed` seconds into a fusion showing `count` images and how clearly, once its intro and lull are over, from the hung portrait’s on; the intro shows its own. */
export function imageAt(elapsed: number, count: number, timing: Pick<FusionTiming, 'image' | 'intro' | 'lull'> = fusionTiming) {
  if (elapsed < firstTurn(timing) || count === 0 || timing.image <= 0) {
    return
  }
  const turn = turnAt(elapsed, timing)
  const start = turnStart(turn, timing)
  return {
    index: turn % count,
    turn: introTurns + turn,
    clarity: clarityBetween(elapsed, start, start + timing.image),
  }
}

/** How many turns of `image` seconds each `seconds` hold, as a fraction: a whole number wherever it lies within {@link sameMoment} of one, so a moment right on a turn is on it however its seconds were added up. */
function turnsIn(seconds: number, image: number) {
  const turns = seconds / image
  const whole = Math.round(turns)
  return Math.abs(turns - whole) * image < sameMoment ? whole : turns
}
