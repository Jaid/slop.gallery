import type ArrivalStage from './base/ArrivalStage.ts'

import {lerp} from 'math'

import {ease} from '#src/lib/tweens.ts'

import EyeArrival, {outward} from './base/EyeArrival.ts'
import {bell, degrees, easeIn, easeOut, lookAround, ringing, smooth, span} from './lib/motion.ts'

/** when the paint clinging to the eye lets go of it as it pops in */
const free = 0.5
/** when the eye hits the paint as it vanishes, and when the hole it left closes and spouts */
const [hit, spout] = [0.5, 0.66]

/** The painting as wet paint: it swells, the eye breaks out dragging a neck of paint after it, which snaps back and splashes; leaving, the eye somersaults and dives in headfirst. */
export default class Liquid extends EyeArrival {
  readonly appear = 1.2
  readonly breach = 0.18
  readonly id = 'liquid'
  readonly plunge = 0.57
  override readonly splashes = true
  readonly vanish = 1.05

  protected appearing(stage: ArrivalStage, seconds: number) {
    const {eye, rest} = stage
    // Quick out of the paint, slower the farther its neck stretches, then off to its place, a little past it and back.
    const depth = lerp(-1.25, 2.45, easeOut(span(seconds, 0.13, free + 0.06), 1.9))
    const gliding = ease({
      curve: 'smooth',
      elasticness: 0.07,
      superellipse: 1,
    }, span(seconds, free - 0.06, this.appear))
    stage.place(depth)
    stage.toward(rest.position, gliding)
    eye.position.y -= bell(Math.min(1, gliding)) * 0.35 * stage.ball
    // It turns to the work a beat after it let go, swinging past a little.
    const settling = 1 - span(seconds, 1, this.appear)
    eye.quaternion.slerpQuaternions(outward, rest.quaternion, smooth(span(seconds, 0.55, 1)))
    lookAround(eye.quaternion, 0, degrees(9) * ringing(seconds - free, 1.9, 5) * smooth(span(seconds, free, free + 0.1)) * settling)
    if (seconds < 0.13) {
      stage.hide()
    } else {
      stage.shape(1, 1 + 0.2 * (seconds < free ? smooth(span(seconds, 0.16, free)) : ringing(seconds - free, 3.4, 5.5) * settling))
    }
    // The paint climbs the eye while it stands in it, then hangs on to it as a neck, which snaps back and swings out.
    const necked = smooth(span(depth, 0.4, 0.85))
    const rising = smooth(span(seconds, 0, 0.14)) * (1 - span(seconds, 0.14, 0.24))
    const neck = seconds < free ? necked * lerp(0.3, 1.85, span(depth, 0.6, 2.4)) : 1.85 * ringing(seconds - free, 3.6, 8.5)
    const calming = 1 - smooth(span(seconds, 0.9, this.appear))
    const broken = Math.max(0, seconds - 0.17)
    const snapped = Math.max(0, seconds - free)
    stage.paint({
      bump: [(0.5 * rising + neck) * calming, seconds < free ? lerp(1.1, 0.56, span(depth, 0.4, 2.2)) : lerp(0.56, 1.3, easeOut(span(snapped, 0, 0.25)))],
      collar: depth < 1 ? [Math.sqrt(Math.max(0, 1 - depth * depth)), 0.34 * smooth(span(seconds, 0.16, 0.24)) * (1 - necked)] : [0, 0],
      core: [0.22 * smooth(span(seconds, 0, 0.1)) * (1 - smooth(span(seconds, 0.14, 0.3))), 0.6],
      waves: [
        [1 + 7.2 * broken, 0.16 * span(broken, 0, 0.05) * Math.exp(-2 * broken) * calming, 1.5, 1.5],
        [0.5 + 7.6 * snapped, 0.34 * span(snapped, 0, 0.06) * Math.exp(-2.7 * snapped) * calming, 1.35, 1.3],
      ],
      crest: 0.35 * calming,
      refraction: 0.55,
      wet: 1.3,
    })
    stage.fling(snapped + (seconds > free ? 0.03 : 0), 0.85, calming)
  }

  protected vanishing(stage: ArrivalStage, seconds: number) {
    const {at, ball, eye, rest} = stage
    // Up and away from the painting to take a run, then down into it ever faster.
    const run = smooth(span(seconds, 0, 0.2))
    const diving = span(seconds, 0.14, 0.58)
    const {x, y, z} = rest.position
    const aligned = smooth(span(diving, 0, 0.85))
    eye.position.set(lerp(x, at.x, aligned), lerp(y + 0.7 * run * ball, at.y, aligned) + bell(diving) * 1.1 * ball, lerp(z + 0.6 * run * ball, at.z - 1.35 * ball, easeIn(diving, 2.1)))
    // Over backward, its iris up and round, until it leads into the paint.
    const flip = smooth(span(seconds, 0.06, 0.4))
    eye.quaternion.slerpQuaternions(rest.quaternion, outward, flip)
    lookAround(eye.quaternion, 0, -Math.PI * flip)
    if (seconds >= 0.58) {
      stage.hide()
    } else {
      stage.shape(1, 1 + 0.28 * easeIn(diving) - 0.1 * bell(span(seconds, 0, 0.2)))
    }
    const {depth} = stage
    const caving = -0.95 * bell(span(seconds, hit, spout + 0.02))
    const spouting = 1.15 * bell(easeOut(span(seconds, spout, spout + 0.2), 1.5))
    const rebound = -0.22 * bell(span(seconds, spout + 0.18, this.vanish))
    const calming = 1 - smooth(span(seconds, 0.82, this.vanish))
    const struck = Math.max(0, seconds - hit)
    const fallen = Math.max(0, seconds - spout - 0.14)
    stage.paint({
      bump: [caving + spouting + rebound, lerp(1.15, 0.55, smooth(span(seconds, spout - 0.06, spout + 0.03)))],
      collar: seconds > hit && seconds < 0.6 && Math.abs(depth) < 1 ? [Math.sqrt(1 - depth * depth), 0.35] : [0, 0],
      waves: [
        [0.7 + 7.8 * struck, 0.38 * span(struck, 0, 0.05) * Math.exp(-2.6 * struck) * calming, 1.4, 1.35],
        [0.3 + 6.5 * fallen, 0.2 * span(fallen, 0, 0.06) * calming, 1, 0.9],
      ],
      crest: 0.35 * calming,
      refraction: 0.55,
      wet: 1.3,
    })
    stage.fling(struck, 1, calming)
  }
}
