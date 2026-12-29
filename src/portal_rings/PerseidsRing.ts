import {exp, log, mix, smoothstep, step, vec3} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'

import PhasedRing from './base/PhasedRing.ts'
import {around, clustered, twinkle} from './lib/patterns.ts'
import {coasted, turn} from './lib/ringNodes.ts'

const meteors = 70
const train = 150

export default class PerseidsRing extends PhasedRing {
  readonly description = 'The Perseids, the shower of every August: seventy meteors, each burning a train of glowing dust into the air, white at its head and cooling behind it. The trains hang there after the meteors are gone, and the wind bends and frays them.'
  override readonly grains = [this.swarm(meteors * train, mote => {
    const {age, clock, rim, roll, speed, swirl} = mote
    const {group, own, place} = clustered(mote.index, train)
    const isHead = step(place, 0.5)
    const angle = group.add(own(1).mul(0.7)).mul(turn / meteors)
    const [pace, reach] = [speed.mul(own(2).mul(0.9).add(0.7)), own(3).mul(1.1).add(0.85)]
    const starts = own(4).pow(2).mul(0.16)
    const now = age.sub(starts).max(0)
    const tip = coasted(now, pace, reach)
    const along = place.sub(1).add(roll(1)).div(train - 1).mul(reach).mul(0.97)
    const passed = log(along.div(reach).oneMinus().max(0.02)).negate().mul(reach).div(pace)
    const free = now.sub(passed).max(0)
    const drift = exp(free.mul(-2.5)).oneMinus()
    const lean = own(5).sub(0.5).mul(1.1)
    const at = carried(around(angle, along.add(1.02), along.mul(lean)), drift.mul(0.17), clock.mul(0.6).add(own(6)), 1.4)
    const lasts = roll(2).mul(0.55).add(0.2)
    const dust = mix(swirl.mul(2.2), mix(rim, vec3(1), 0.3).mul(3.6), exp(free.mul(-9))).mul(smoothstep(lasts, 0, free)).mul(step(along, tip)).mul(twinkle(clock, roll(3), 26, 2).add(0.4))
    const burning = smoothstep(1.02, 0.85, tip.div(reach)).mul(step(starts, age))
    return {
      at: mix(at.add(vec3(roll(4).sub(0.5), roll(5).sub(0.5), 0).mul(drift.mul(0.03))), around(angle, tip.add(1.02), tip.mul(lean)), isHead),
      light: mix(dust, vec3(5, 5, 4.7).mul(burning), isHead),
      size: mix(roll(6).pow(4).mul(0.009).add(0.0115), 0.026, isHead),
      streak: around(angle, reach.sub(tip).mul(isHead).mul(-0.14), 0),
    }
  })]
  readonly id = 'perseids'
  override readonly lifetime = 1.25
  override readonly pace = 0.925
  override readonly reach = 1.125
  readonly title = 'Perseids'
}
