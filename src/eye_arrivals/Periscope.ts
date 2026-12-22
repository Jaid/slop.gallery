import type ArrivalStage from './base/ArrivalStage.ts'

import {ease} from '#src/lib/tweens.ts'

import EyeArrival, {outward} from './base/EyeArrival.ts'
import {bell, degrees, easeIn, keyed, lookAround, smooth, span} from './lib/motion.ts'

/** how far out of the painting it stands as it pops in: it peeks, bobs, ducks to gather itself and is out */
const peeking = [[0.06, -1.25], [0.3, -0.08], [0.42, -0.24], [0.92, -0.2], [1.04, -0.5], [1.24, 1.5]] as const
/** which way it looks meanwhile, in degrees: one way, the other, straight ahead */
const scanning = [[0.36, 0], [0.45, -52], [0.6, -52], [0.72, 52], [0.88, 52], [0.96, 0]] as const
/** how far out of the painting it stands as it vanishes, once it ducked under: it peeks out once more and sinks for good */
const ducking = [[0.32, -1.25], [0.58, -1.25], [0.72, -0.28], [0.98, -0.34], [1.24, -1.25]] as const
/** when it pops out for good, when it ducks under and when it sinks for good */
const [popped, under, sunk] = [1.15, 0.29, 1.14]

/** The painting as a pond with something living in it: the eye peeks out halfway, looks left and right and comes out once the coast is clear; leaving, it backs into the painting, still staring at you, peeks out once more and sinks. */
export default class Periscope extends EyeArrival {
  readonly appear = 1.7
  readonly breach = 0.14
  readonly id = 'periscope'
  readonly plunge = under
  override readonly splashes = true
  readonly vanish = 1.45

  protected appearing(stage: ArrivalStage, seconds: number) {
    const {eye, rest} = stage
    const depth = keyed(seconds, peeking)
    const gliding = ease({
      curve: 'smooth',
      elasticness: 0.06,
      superellipse: 1,
    }, span(seconds, 1.12, this.appear))
    const waiting = smooth(span(seconds, 0.3, 0.42)) * (1 - smooth(span(seconds, 0.84, 0.94)))
    stage.place(depth + 0.035 * Math.sin(seconds * 17) * waiting)
    stage.toward(rest.position, gliding)
    eye.quaternion.slerpQuaternions(outward, rest.quaternion, smooth(span(seconds, 1.16, 1.55)))
    lookAround(eye.quaternion, degrees(keyed(seconds, scanning)), degrees(-4) * waiting)
    if (seconds < 0.06) {
      stage.hide()
    } else {
      stage.shape(1, 1 - 0.14 * bell(span(seconds, 0.92, 1.08)) + 0.2 * bell(span(seconds, 1.06, 1.34)) - 0.08 * bell(span(seconds, 1.34, 1.52)))
    }
    const calming = 1 - smooth(span(seconds, 1.42, this.appear))
    const glanced = seconds - 0.62
    const peeked = Math.max(0, seconds - 0.12)
    const out = Math.max(0, seconds - popped)
    stage.paint({
      bump: [(0.28 * smooth(span(seconds, 0, 0.08)) * (1 - span(seconds, 0.08, 0.16)) + 0.75 * bell(span(seconds, 1.12, 1.27)) - 0.3 * bell(span(seconds, 1.27, 1.42))) * calming, 0.85],
      collar: Math.abs(depth) < 1 && gliding < 0.2 ? [Math.sqrt(1 - depth * depth), 0.2 * smooth(span(seconds, 0.1, 0.2)) * (1 - span(depth, 0.5, 1))] : [0, 0],
      waves: [
        // One ring as it peeks out, then a faint one as it looks the other way.
        glanced < 0 ? [0.8 + 5.5 * peeked, 0.13 * span(peeked, 0, 0.06) * Math.exp(-3.4 * peeked), 1.2, 1.1] : [0.8 + 5 * glanced, 0.07 * span(glanced, 0, 0.08) * Math.exp(-3.4 * glanced), 1.1, 1],
        [0.8 + 7.5 * out, 0.27 * span(out, 0, 0.06) * Math.exp(-3 * out) * calming, 1.35, 1.3],
      ],
      crest: 0.3 * calming,
      refraction: 0.45,
      wet: 1.1,
    })
    stage.fling(out, 0.4, calming)
  }

  protected vanishing(stage: ArrivalStage, seconds: number) {
    // Frozen for a blink, then backward into the paint in one go, looking at you all along.
    stage.enter(-1.25, smooth(span(seconds, 0.06, 0.25)), easeIn(span(seconds, 0.07, 0.32), 2.2))
    if (seconds >= 0.32) {
      stage.place(keyed(seconds, ducking))
    }
    const {depth} = stage
    if (depth <= -1.2) {
      stage.hide()
    } else {
      stage.shape(1 + 0.07 * bell(span(seconds, 0, 0.12)), 1 + 0.16 * bell(span(seconds, 0.08, 0.32)))
    }
    const calming = 1 - smooth(span(seconds, 1.28, this.vanish))
    const ducked = Math.max(0, seconds - under)
    const again = Math.max(0, seconds - 0.64)
    const gone = seconds - sunk
    stage.paint({
      bump: [(-0.55 * bell(span(seconds, 0.24, 0.4)) + 0.5 * bell(span(seconds, 0.38, 0.52)) + 0.22 * bell(span(seconds, 0.5, 0.64)) - 0.24 * bell(span(seconds, 1.06, 1.3))) * calming, 0.85],
      collar: Math.abs(depth) < 1 && seconds > 0.55 ? [Math.sqrt(1 - depth * depth), 0.18] : [0, 0],
      waves: [
        [0.8 + 7.5 * ducked, 0.27 * span(ducked, 0, 0.06) * Math.exp(-3 * ducked) * calming, 1.35, 1.3],
        gone < 0 ? [0.8 + 5 * again, 0.08 * span(again, 0, 0.06) * Math.exp(-3 * again), 1.1, 1] : [0.3 + 6 * gone, 0.13 * span(gone, 0, 0.06) * calming, 1.1, 1],
      ],
      crest: 0.3 * calming,
      refraction: 0.45,
      wet: 1.1,
    })
    stage.fling(ducked, 0.45, calming)
  }
}
