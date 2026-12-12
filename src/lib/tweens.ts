import {clamp, fade} from 'math'

/**
 * The ways something can run from where it starts to where it ends over a while, as a tween’s `curve` picks:
 * - `coast` is fastest as it leaves and brakes ever harder, like a shockwave slowing to a halt by itself: 95% of the way there by the end of the while, it creeps on toward its end after;
 * - `linear` keeps a steady pace;
 * - `superellipse` runs along a quarter of a superellipse, as CSS’s `corner-shape` draws a corner, which the tween’s `superellipse` shapes, see {@link superellipse};
 * - `pop` is fastest at first, swings past its end by the tween’s elasticness and settles back;
 * - `smooth` starts slowly, swells past its end by the elasticness just after halfway and settles back gently;
 * - `spring` swings past its end by the elasticness and wobbles around it, every swing smaller, the more often the more elastic it is, until it rests by the end of the while;
 * - `bounce` drops into its end ever faster and bounces back off it three times, the first time as far as the elasticness, every bounce that much shallower than the one before.
 */
export const tweenCurves = ['coast', 'linear', 'superellipse', 'pop', 'smooth', 'spring', 'bounce'] as const
export type TweenCurve = typeof tweenCurves[number]
/** the curves that the tween’s elasticness shapes */
export const elasticCurves = ['pop', 'smooth', 'spring', 'bounce'] as const satisfies ReadonlyArray<TweenCurve>
export type ElasticCurve = typeof elasticCurves[number]
/** how something runs from where it starts to where it ends */
export type Tween = {
  curve: TweenCurve
  /** how far the elastic curves swing past the end or bounce back off it, as a share of the way: at 0.1, `pop` peaks 10% past the end; at 0, every one of them comes to its end without swinging past it or bouncing back */
  elasticness: number
  /** how the `superellipse` curve bends, as the K of CSS’s `superellipse()`, its exponent being 2 to the K: 1 is round, a quarter circle, 2 the squircle, infinity square, 0 a bevel, the straight line, −1 a scoop and minus infinity a notch */
  superellipse: number
}

/** how fast {@link coast} brakes: how many times it slows down by e over the while, so it has come 95% of the way by its end */
export const coastRate = -Math.log(1 - 0.95)
/** how fast a spring’s swings die away over the while: to a thousandth by its end */
const springDecay = Math.log(1000)
/** the share of the while from which a spring is eased to rest, so it rests by the end however elastic it is */
const springCalm = 0.7
/** the furthest a spring swings past its end, beyond which it would only wobble ever faster */
const springMost = 0.9
/** how often a bounce bounces back off its end */
const bounces = 3
/** Eases from 0 to 1, fastest at first, past 1 and back to it by its end, as far as `back` has it: as the cubic ease-out at 0, which never overshoots. */
const easeOutBack = (t: number, back: number) => 1 + (back + 1) * (t - 1) ** 3 + back * (t - 1) ** 2
/** how far {@link easeOutBack} overshoots 1 with `back`: 4c³ / 27(c + 1)², which rises with it from 0 at 0 */
const overshootOf = (back: number) => 4 * back ** 3 / (27 * (back + 1) ** 2)

/** The `back` of {@link easeOutBack} that has it overshoot 1 by `overshoot`, like 1.70158 for a tenth, found by halving. */
export function backFor(overshoot: number) {
  if (overshoot <= 0) {
    return 0
  }
  let low = 0
  let high = 2
  while (overshootOf(high) < overshoot) {
    high *= 2
  }
  for (let step = 0; step < 60; step++) {
    const middle = (low + high) / 2
    if (overshootOf(middle) < overshoot) {
      low = middle
    } else {
      high = middle
    }
  }
  return (low + high) / 2
}

/** How far a quarter of the superellipse of `k` has come at `t` of its while: the quarter of |x|^n + |y|^n = 1 with n = 2^k, as CSS’s `superellipse()` has it, bulging toward the corner where its start meets its end, from a jump right at its start at infinity over a quarter circle at 1 and a straight line at 0 to a jump right at its end at minus infinity. */
export function superellipse(t: number, k: number) {
  const exponent = 2 ** k
  return (1 - (1 - t) ** exponent) ** (1 / exponent)
}
/** How far something coasting has come at `t` of its while, on past its end too: fastest as it leaves, braking ever harder, 95% of the way by the end and creeping on toward it, never quite there, as a shockwave slows to a halt by itself. */
function coast(t: number) {
  return 1 - Math.exp(-coastRate * Math.max(t, 0))
}
/**
 * How far a spring has sprung at `t` of its while, from rest at 0 to rest at 1 by the end: a damped spring whose first swing carries it past 1 by `elasticness`, at most {@link springMost}, its swings dying away to a thousandth over the while, so the more elastic, the less damped and the more often it swings, and eased to rest from {@link springCalm} on. Without any elasticness, it is critically damped and never swings past 1.
 */
function spring(t: number, elasticness: number) {
  const calm = 1 - fade(clamp((t - springCalm) / (1 - springCalm), 0, 1))
  const overshoot = Math.min(elasticness, springMost)
  if (overshoot <= 0) {
    return 1 - Math.exp(-springDecay * t) * (1 + springDecay * t) * calm
  }
  // A damped spring released from rest swings past by e^(−ζπ / √(1 − ζ²)) at first.
  const logarithm = -Math.log(overshoot)
  const damping = logarithm / Math.hypot(Math.PI, logarithm)
  const swing = springDecay / damping * Math.sqrt(1 - damping ** 2)
  return 1 - Math.exp(-springDecay * t) * (Math.cos(swing * t) + springDecay / swing * Math.sin(swing * t)) * calm
}
/** How far a bounce has come at `t` of its while: dropping into 1 ever faster, then bouncing back off it {@link bounces} times, the first time as far back as `elasticness`, every bounce that much shallower than the one before, at rest by the end. Without any elasticness, it drops into 1 right at the end. */
function bounce(t: number, elasticness: number) {
  // A bounce rises as high as the square of how fast it left, so every bounce leaves that much slower than the one before arrived.
  const restitution = Math.sqrt(clamp(elasticness, 0, 1))
  let stretches = 1
  for (let count = 1; count <= bounces; count++) {
    stretches += 2 * restitution ** count
  }
  const drop = 1 / stretches
  if (t < drop) {
    return (t / drop) ** 2
  }
  let from = drop
  for (let count = 1; count <= bounces; count++) {
    const half = drop * restitution ** count
    if (t < from + 2 * half) {
      return 1 - restitution ** (2 * count) * (1 - ((t - from) / half - 1) ** 2)
    }
    from += 2 * half
  }
  return 1
}
/** how far along its way each of the {@link tweenCurves} has come at `t` of its while, between 0 and 1, from 0 to 1 and on past 1 where it overshoots or short of it where it bounces back */
const eases: Record<TweenCurve, (t: number, tween: Tween) => number> = {
  coast,
  linear: t => t,
  superellipse: (t, {superellipse: k}) => superellipse(t, k),
  pop: (t, {elasticness}) => easeOutBack(t, backFor(elasticness)),
  smooth: (t, {elasticness}) => easeOutBack(fade(t), backFor(elasticness)),
  spring: (t, {elasticness}) => spring(t, elasticness),
  bounce: (t, {elasticness}) => bounce(t, elasticness),
}

/** How far along its way the tween has come at `t` of its while: 0 at its start, 1 at its end, where it stays, but for {@link coast}, which creeps on toward it. */
export function ease(tween: Tween, t: number) {
  return tween.curve === 'coast' ? coast(t) : eases[tween.curve](clamp(t, 0, 1), tween)
}
