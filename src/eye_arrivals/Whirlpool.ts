import type ArrivalStage from './base/ArrivalStage.ts'

import {lerp} from 'math'

import {ease} from '#src/lib/tweens.ts'

import EyeArrival, {outward} from './base/EyeArrival.ts'
import {bell, easeIn, easeOut, keyed, lookAround, smooth, span} from './lib/motion.ts'

/** how far the picture is wound round the drain as the eye pops in, in radians: wound up, let go, a little past straight and back */
const unwinding = [[0, 0], [0.38, -5.2], [0.88, 0.75], [1.08, -0.18], [1.3, 0]] as const
/** likewise as it vanishes, wound the other way */
const winding = [[0, 0], [0.55, 5.4], [0.74, 5.8], [1.08, 0]] as const
/** how far the drain stands open as the eye pops in and as it vanishes, 0–1 */
const opening = [[0, 0], [0.32, 1], [0.5, 0.8], [0.8, 0]] as const
const closing = [[0.04, 0], [0.4, 1], [0.7, 0.85], [0.8, 0]] as const

/** The painting as a drain: the picture whirls round a hole, which the eye spirals up out of; leaving, it circles the drain, dizzy, and goes down it. */
export default class Whirlpool extends EyeArrival {
  readonly appear = 1.3
  readonly breach = 0.36
  readonly id = 'whirlpool'
  readonly plunge = 0.74
  override readonly splashes = true
  readonly vanish = 1.1

  protected appearing(stage: ArrivalStage, seconds: number) {
    const {eye, rest} = stage
    const coming = span(seconds, 0.3, 0.86)
    const angle = Math.PI * 2 * 1.4 * (1 - easeOut(coming, 1.6))
    // No wider than the frame leaves it room.
    const circle = Math.min(1.15, stage.room) * bell(easeOut(coming, 1.3))
    stage.place(lerp(-0.45, 2.3, easeOut(coming, 1.4)), Math.cos(angle) * circle, Math.sin(angle) * circle)
    stage.toward(rest.position, ease({
      curve: 'smooth',
      elasticness: 0.05,
      superellipse: 1,
    }, span(seconds, 0.6, this.appear)))
    eye.quaternion.slerpQuaternions(outward, rest.quaternion, smooth(span(seconds, 0.7, 1.15)))
    lookAround(eye.quaternion, 0, 0, Math.PI * 2 * 1.75 * (1 - easeOut(span(seconds, 0.3, 1.15), 2.2)))
    if (seconds < 0.3) {
      stage.hide()
    } else {
      stage.shape(lerp(0.12, 1, easeOut(span(seconds, 0.3, 0.72), 1.8)), 1 + 0.25 * bell(span(seconds, 0.3, 0.7)))
    }
    const opened = keyed(seconds, opening)
    const out = Math.max(0, seconds - 0.62)
    stage.paint({
      twist: [keyed(seconds, unwinding), 2.6],
      bump: [-1.5 * opened, 0.95],
      arms: [0.2 * smooth(span(seconds, 0, 0.3)) * (1 - smooth(span(seconds, 0.75, 1.15))), -14 * seconds],
      throat: [0.96 * opened, 0.62 * opened + 0.05],
      core: [0.22 * bell(span(seconds, 0.12, 0.5)), 0.45],
      waves: [[0.6 + 6.5 * out, 0.16 * span(out, 0, 0.08) * Math.exp(-2.6 * out) * (1 - smooth(span(seconds, 1.05, this.appear))), 1.4, 1.3]],
      crest: 0.3,
      refraction: 0.3,
      wet: 1.1,
    })
  }

  protected vanishing(stage: ArrivalStage, seconds: number) {
    const {eye, rest} = stage
    // Drawn off its place onto its way round the drain, ever tighter, quicker and smaller, and down.
    const caught = smooth(span(seconds, 0, 0.34))
    const going = span(seconds, 0.04, 0.76)
    const angle = Math.PI / 2 - Math.PI * 2 * 1.9 * easeIn(going, 1.7)
    const circle = 1.9 * (1 - easeIn(going, 1.5))
    stage.place(lerp(3.2, -0.5, easeIn(going, 1.4)), Math.cos(angle) * circle, Math.sin(angle) * circle)
    stage.toward(rest.position, 1 - caught)
    eye.quaternion.copy(rest.quaternion).slerp(outward, smooth(span(seconds, 0.3, 0.7)))
    lookAround(eye.quaternion, 0, 0, -Math.PI * 2 * 1.6 * easeIn(going, 1.8))
    if (seconds >= 0.76) {
      stage.hide()
    } else {
      stage.shape(lerp(1, 0.14, easeIn(span(seconds, 0.3, 0.76), 1.5)), 1 + 0.4 * easeIn(span(seconds, 0.4, 0.76)))
    }
    const opened = keyed(seconds, closing)
    const gulped = Math.max(0, seconds - 0.78)
    const calming = 1 - smooth(span(seconds, 0.9, this.vanish))
    stage.paint({
      twist: [keyed(seconds, winding), 2.6],
      bump: [-1.5 * opened + 0.7 * bell(span(seconds, 0.76, 0.92)) - 0.2 * bell(span(seconds, 0.92, this.vanish)), lerp(0.95, 0.6, span(seconds, 0.74, 0.8))],
      arms: [0.2 * smooth(span(seconds, 0.04, 0.3)) * (1 - smooth(span(seconds, 0.66, 0.9))), 14 * seconds],
      throat: [0.96 * opened, 0.62 * opened + 0.05],
      waves: [[0.4 + 7 * gulped, 0.24 * span(gulped, 0, 0.06) * calming, 1.3, 1.2]],
      crest: 0.3,
      refraction: 0.3,
      wet: 1.1,
    })
    stage.fling(gulped, 0.35, calming)
  }
}
