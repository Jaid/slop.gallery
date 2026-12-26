import {cos, float, floor, hash, mix, sin, step, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {shifted, spun} from './lib/patterns.ts'
import {turn} from './lib/ringNodes.ts'

const orbiters = 44
const marks = 230

export default class SlingshotRing extends PhasedRing {
  readonly description = 'Forty-four comets fall round the portal in every direction, on orbits of their own, close and fast in front of it and out behind it again, so their trails wrap it in a ball of yarn made of light. At the end each is flung off into the room.'
  override readonly grains = [this.swarm(orbiters * marks, mote => {
    const {age, front, index, life, rim, roll, swirl, wane} = mote
    const body = floor(float(index).div(marks))
    const own = (salt: number) => hash(body.add(salt * 877 + 31))
    const place = float(index).sub(body.mul(marks))
    const isHead = step(place, 0.5)
    const lag = place.div(marks).pow(1.2).mul(0.3)
    const time = age.sub(lag).max(0)
    const flung = time.sub(own(5).mul(0.25).add(0.62).mul(life)).max(0)
    // An orbit in a plane of its own.
    const axis = own(1).mul(turn)
    const lean = own(2).mul(2).sub(1).acos()
    const phase = own(3).mul(turn).add(time.mul(own(4).mul(3).add(6.4)).mul(step(0.5, own(6)).mul(2).sub(1))).sub(flung.mul(5))
    const wide = own(7).mul(0.5).add(0.72)
    const reach = this.frontAt(time, mote).mul(wide).max(1.06).add(flung.mul(3.2))
    const [x, y] = [cos(phase).mul(reach), sin(phase).mul(reach)]
    const tipped = vec3(x, y.mul(cos(lean)), y.mul(sin(lean)))
    const at = vec3(spun(tipped.xy, axis), tipped.z)
    const near = at.z.div(front).mul(0.55).add(0.75).clamp(0.2, 1.3)
    const thin = lag.div(0.3).oneMinus()
    return {
      at: at.add(vec3(roll(1).sub(0.5), roll(2).sub(0.5), roll(3).sub(0.5)).mul(lag.mul(0.08))),
      light: mix(mix(mix(swirl, shifted(swirl, 0.7), own(8)).mul(1.6), rim.mul(2.4), thin.pow(4)).mul(thin.pow(1.5)), vec3(4.8), isHead).mul(near).mul(wane.oneMinus().pow(0.8)).mul(step(lag, age)),
      size: mix(0.0112, 0.024, isHead),
      solid: isHead.oneMinus().mul(thin).mul(0.3).mul(wane.oneMinus()),
    }
  })]
  readonly id = 'slingshot'
  override readonly lifetime = 1.25
  override readonly pace = 0.95
  override readonly reach = 1.09
  readonly title = 'Slingshot'
}
