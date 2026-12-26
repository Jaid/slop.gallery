import type {F, V3} from './lib/patterns.ts'

import {exp, float, floor, hash, mix, smoothstep, step, vec3} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'

import PhasedRing from './base/PhasedRing.ts'
import {around, shifted} from './lib/patterns.ts'
import {coasted, turn} from './lib/ringNodes.ts'

const flights = 11
const fireballs = 6
const train = 90

export default class ProcessionRing extends PhasedRing {
  readonly description = 'The Great Meteor Procession, which crossed the sky of 1860 in single file. Eleven files of fireballs glide round the portal, slow and level, each laying a train of glowing air behind it that doesn’t follow. The wind gets hold of the trains, bends them into waves and loops and spreads them until they are gone.'
  override readonly grains = [this.swarm(flights * fireballs * train, mote => {
    const {age, clock, index, rim, roll, speed, swirl, t, wane} = mote
    const ball = floor(float(index).div(train))
    const file = floor(ball.div(fireballs))
    const own = (salt: number) => hash(ball.add(salt * 733 + 11))
    const ofFile = (salt: number) => hash(file.add(salt * 419 + 7))
    const place = float(index).sub(ball.mul(train))
    const isHead = step(place, 0.5)
    const link = ball.sub(file.mul(fireballs))
    const starts = ofFile(1).mul(0.16)
    const lived = age.sub(starts).max(0)
    const pace = ofFile(2).mul(0.8).add(1.5)
    const slot = file.mul(turn / flights).add(ofFile(3).mul(0.3)).sub(link.mul(0.078)).sub(own(1).mul(0.06))
    const lane = ofFile(4).sub(0.5).mul(0.24).add(own(2).sub(0.5).mul(0.2))
    const height = ofFile(5).sub(0.5).mul(0.7).add(own(3).sub(0.5).mul(0.12))
    // Each bit of the train stays where the ball was as it laid it.
    const laidAt = (laid: F) => around(slot.add(coasted(laid, pace, 1.5)), coasted(laid, speed.mul(0.92), 0.9).add(1.03).add(lane.mul(laid.mul(5).min(1))), height)
    const share = place.add(roll(1)).div(train).mul(isHead.oneMinus())
    const laid = lived.mul(share.oneMinus())
    const old = lived.sub(laid)
    const wind = old.mul(old).mul(0.72)
    const wide = roll(2).add(roll(3)).sub(1).mul(old.mul(0.055).add(0.002))
    const blown = (spot: V3) => carried(spot.add(spot.normalize().mul(wide)), wind, clock.mul(0.35), 1.1)
    const at = blown(laidAt(laid))
    const goes = smoothstep(own(4).mul(0.35).add(0.62), own(4).mul(0.35), wane)
    const hot = exp(old.mul(-11))
    const color = mix(mix(swirl.mul(1.2), shifted(swirl, 0.75).mul(1.4), step(0.62, ofFile(6))), rim.mul(2.2), hot)
    return {
      at,
      light: mix(color.mul(hot.mul(1.1).add(0.85)).mul(goes).mul(smoothstep(0.03, 0.12, laid)).mul(share.oneMinus().pow(0.7)), vec3(4).mul(smoothstep(0.42, 0.14, wane)), isHead).mul(step(starts, age)).mul(smoothstep(1, 0.86, t)),
      size: mix(old.mul(0.014).add(0.0105), own(5).pow(2).mul(0.018).add(0.024), isHead),
      // Long enough to reach the next one, so the train has no gaps.
      streak: blown(laidAt(laid.sub(lived.mul(2.4 / train)).max(0))).sub(at).mul(isHead.oneMinus()),
    }
  })]
  readonly id = 'procession'
  override readonly lifetime = 1.3
  override readonly reach = 0.9
  readonly title = 'Procession'
  protected override readonly waning = 0.4
}
