import type ArrivalStage from './base/ArrivalStage.ts'

import {degreesToRadians, lerp, smoothstep} from 'math'

import {ease} from '#src/lib/tweens.ts'

import EyeArrival, {outward} from './base/EyeArrival.ts'
import {bell, easeIn, easeOut, keyed, lookAround, ringing, span} from './lib/motion.ts'

/** when the canvas gives way as the eye pops in, and how far it has stretched by then */
const [snap, stretched] = [0.48, 1.75]
/** how far the eye pushes the canvas out until it gives way: it leans in, slips back and puts its weight into it */
const pushing = [[0, 0], [0.15, 0.7], [0.23, 0.55], [0.42, stretched], [snap, stretched - 0.08]] as const
/** how closely the canvas hugs the eye pressing against it: hardly, tenting widely round it */
const taut = 0.42
/** when the eye runs into the canvas as it vanishes, and when that gives way */
const [bump, through] = [0.42, 0.55]

/** The painting as stretched canvas: the eye presses through from behind until it snaps out, the canvas twanging like a drum; leaving, it takes a run-up, bounces into the canvas and pops through. */
export default class Canvas extends EyeArrival {
  readonly appear = 1.15
  readonly breach = snap
  readonly id = 'canvas'
  readonly plunge = through
  readonly vanish = 0.95

  protected appearing(stage: ArrivalStage, seconds: number) {
    const {at, ball, eye, rest} = stage
    if (seconds < snap) {
      // Behind the canvas all along, only its shape shows, trembling as it strains.
      stage.place(-1.3)
      stage.hide()
      const push = keyed(seconds, pushing)
      const strain = span(seconds, 0.24, snap)
      at.x += Math.sin(seconds * 95) * 0.025 * strain * ball
      at.y += Math.sin(seconds * 71 + 1) * 0.02 * strain * ball
      stage.paint({
        skin: [push, taut],
        core: [0.2 * easeIn(push / stretched), 0.34],
        refraction: -0.34,
        relief: 1.7,
        wet: 0.4,
      })
      return
    }
    const since = seconds - snap
    // Let go, it shoots off past its place and comes back to it.
    const flying = ease({
      curve: 'pop',
      elasticness: 0.16,
      superellipse: 1,
    }, span(seconds, snap, this.appear))
    stage.place(stretched - 1.1)
    stage.toward(rest.position, flying)
    eye.quaternion.slerpQuaternions(outward, rest.quaternion, smoothstep(snap + 0.1, 0.98, seconds))
    const settling = 1 - span(seconds, 0.95, this.appear)
    lookAround(eye.quaternion, degreesToRadians(7) * ringing(since, 3.1, 5) * settling * span(since, 0, 0.08), degreesToRadians(-10) * ringing(since, 2.6, 5) * settling * span(since, 0, 0.08))
    stage.shape(1, 1 + 0.34 * ringing(since, 4.6, 6) * settling)
    const calming = 1 - smoothstep(0.92, this.appear, seconds)
    stage.paint({
      bump: [1.6 * ringing(since, 5.6, 5.2) * calming, lerp(1.25, 2.9, easeOut(span(since, 0, 0.16)))],
      waves: [[1 + 11 * since, 0.3 * Math.exp(-3.6 * since) * calming, 2.2, 1.6]],
      refraction: -0.34,
      relief: 1.7,
      wet: 0.4,
    })
  }

  protected vanishing(stage: ArrivalStage, seconds: number) {
    const {at, ball, eye, rest} = stage
    const {x, y, z} = rest.position
    // A step back, then at the canvas, which takes it until it stands halfway in and holds it there for a beat.
    const back = smoothstep(0, 0.2, seconds)
    const running = easeIn(span(seconds, 0.17, bump), 1.9)
    const denting = easeOut(span(seconds, bump, through - 0.03))
    const aligned = smoothstep(0.12, bump, seconds)
    eye.position.set(lerp(x, at.x, aligned), lerp(y, at.y, aligned), lerp(z + 1.1 * back * ball, at.z + 1.1 * ball, running))
    if (denting > 0) {
      stage.place(lerp(1.1, 0.3, denting))
    }
    // Round to face the painting over its shoulder.
    const turned = smoothstep(0, 0.26, seconds)
    eye.quaternion.slerpQuaternions(rest.quaternion, outward, turned)
    lookAround(eye.quaternion, Math.PI * turned, 0)
    const since = seconds - through
    if (since >= 0) {
      stage.place(-1.3)
      stage.hide()
      const calming = 1 - smoothstep(0.76, this.vanish, seconds)
      stage.paint({
        bump: [-1.5 * ringing(since, 5.6, 5.2) * calming, lerp(1.3, 2.9, easeOut(span(since, 0, 0.14)))],
        waves: [[0.8 + 11 * since, 0.3 * Math.exp(-3.6 * since) * calming, 2.2, 1.6]],
        refraction: -0.34,
        relief: 1.7,
        wet: 0.4,
      })
      return
    }
    stage.shape(1, 1 + 0.18 * running * (1 - denting) - 0.24 * denting - 0.08 * bell(back))
    stage.paint({
      skin: [-0.95 * denting, taut],
      bump: [-0.3 * denting, 2.6],
      refraction: -0.34,
      relief: 1.7,
      wet: 0.4,
    })
  }
}
