import type {PaintState} from '#src/lib/gallery/interpretation/PaintSurface.ts'
import type ArrivalStage from './base/ArrivalStage.ts'

import {lerp} from 'math'

import {ease} from '#src/lib/tweens.ts'

import EyeArrival, {outward} from './base/EyeArrival.ts'
import {bell, degrees, keyed, lookAround, ringing, smooth, span} from './lib/motion.ts'

/** how far the lids reach from their middle to either corner, in the eye’s radii */
const corners = 0.94
/** how far the painting swells over the eye asleep behind it, a closed lid */
const swollen = 0.74
/** how far it swells as the eye pops in and as it vanishes, as a share of that */
const swelling = [[0, 0], [0.26, 1], [0.57, 1], [0.7, 1.12], [0.96, 0]] as const
const smoothing = [[0.1, 0], [0.4, 1.08], [0.5, 1], [0.74, 1], [1.06, 0]] as const
/** how far either lid opens as the eye pops in: a sleepy peek, a slow blink, wide awake and out of its way */
const waking = [[0.26, 0], [0.38, 0.3], [0.45, 0.24], [0.53, 0], [0.57, 0], [0.7, 0.62], [0.92, 1.3]] as const
/** likewise as it vanishes: they open for the eye to settle in, then shut */
const dozing = [[0.16, 0], [0.36, 1.2], [0.48, 0.6], [0.56, 0.5], [0.66, 0]] as const

/** The painting opens an eye: it swells into a closed lid, blinks awake and lets the eye out; leaving, the eye settles back behind it and the lid shuts. */
export default class Eyelid extends EyeArrival {
  readonly appear = 1.35
  readonly breach = 0.6
  readonly id = 'eyelid'
  override readonly lidded = true
  readonly plunge = 0.65
  readonly vanish = 1.1

  protected appearing(stage: ArrivalStage, seconds: number) {
    const {eye, rest} = stage
    const asleep = swollen * keyed(seconds, swelling)
    stage.place(lerp(asleep - 1.2, 1.2, smooth(span(seconds, 0.7, 0.95))))
    stage.toward(rest.position, ease({
      curve: 'smooth',
      elasticness: 0.06,
      superellipse: 1,
    }, span(seconds, 0.78, this.appear)))
    eye.quaternion.slerpQuaternions(outward, rest.quaternion, smooth(span(seconds, 0.88, 1.22)))
    // Drowsy at first, its look drifts up from below.
    lookAround(eye.quaternion, degrees(-16) * bell(span(seconds, 0.58, 0.82)), degrees(18) * (1 - smooth(span(seconds, 0.36, 0.66))))
    stage.shape(1, 1 + 0.12 * bell(span(seconds, 0.72, 1)) - 0.07 * bell(span(seconds, 1, 1.2)))
    const calming = 1 - smooth(span(seconds, 1.12, this.appear))
    const out = Math.max(0, seconds - 0.8)
    this.lids(stage, asleep, keyed(seconds, waking), {
      crease: 0.9 * smooth(span(seconds, 0.12, 0.26)) * (1 - smooth(span(seconds, 0.76, 0.92))),
      bump: [0.4 * ringing(seconds - 0.92, 4.2, 7) * smooth(span(seconds, 0.92, 0.95)) * calming, 1.4],
      waves: [[1 + 6.5 * out, 0.14 * span(out, 0, 0.08) * Math.exp(-2.6 * out) * calming, 1.5, 1.4]],
      crest: 0.3 * calming,
    })
  }

  protected vanishing(stage: ArrivalStage, seconds: number) {
    const {eye, rest} = stage
    const asleep = swollen * keyed(seconds, smoothing)
    stage.enter(lerp(0.2, asleep - 1.2, smooth(span(seconds, 0.3, 0.44))), smooth(span(seconds, 0, 0.34)), smooth(span(seconds, 0.04, 0.42)))
    // Looking at you until the lids meet, though no farther round than they let it.
    eye.quaternion.copy(rest.quaternion).slerp(outward, 0.45 * smooth(span(seconds, 0, 0.42)))
    lookAround(eye.quaternion, 0, degrees(14) * smooth(span(seconds, 0.5, 0.66)))
    if (seconds >= 0.68) {
      stage.hide()
    }
    const shut = Math.max(0, seconds - 0.64)
    this.lids(stage, asleep, keyed(seconds, dozing), {
      crease: 0.9 * smooth(span(seconds, 0.1, 0.24)) * (1 - smooth(span(seconds, 0.8, 1))),
      bump: [-0.1 * bell(span(seconds, 0.62, 0.76)), 1.2],
      waves: [[1 + 6 * shut, 0.1 * span(shut, 0, 0.06) * (1 - smooth(span(seconds, 0.75, 1.02))), 1.4, 1.3]],
      crest: 0.25,
    })
  }

  /** Lays the painting over the eye as a pair of lids, swollen `asleep` out, each `open` from the middle, and shows of the eye what they leave free. */
  private lids(stage: ArrivalStage, asleep: number, open: number, state: PaintState) {
    const {at, ball, visuals} = stage
    const lidded = asleep > 1e-3
    // Wide open, their corners draw apart too, out of the eye’s way.
    const slit = [corners + 0.75 * smooth(span(open, 0.7, 1.3)), open] as const
    if (lidded) {
      visuals.cut?.show(at, ball, slit, asleep * 0.9)
    }
    stage.paint({
      skin: [asleep, 0.7],
      slit: lidded ? slit : [1, 0],
      refraction: -0.2,
      relief: 1.8,
      wet: 0.5,
      ...state,
    })
  }
}
