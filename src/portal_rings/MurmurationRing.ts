import {mix, smoothstep, vec2, vec3} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, spun, unit} from './lib/patterns.ts'
import {turn} from './lib/ringNodes.ts'

/** the warm green of the light a firefly makes */
const lantern = vec3(1.5, 1.35, 0.34)

export default class MurmurationRing extends PhasedRing {
  readonly description = 'Twelve thousand sparks that fly like a flock of starlings. The swarm bulges, pinches off, folds over itself and streams on round the portal as if it were one animal, dense waves of shade running through it, until it breaks up and settles.'
  override readonly grains = [this.swarm(12_000, mote => {
    const {age, clock, front, rim, roll, swirl, wane} = mote
    const lane = roll(1)
    const angle = roll(2).add(roll(3).mul(0.06)).mul(turn).add(clock.mul(lane.mul(0.5).add(0.9)))
    // The flock is a sheet that folds, thick here and thin there.
    const at0 = around(angle, 1.5, clock.mul(0.55))
    const swell = noise(at0.mul(0.95)).mul(0.55)
    const pinch = unit(noise(at0.mul(1.25).add(5)).mul(1.6)).mul(0.36).add(0.035)
    const [side, over] = [roll(4).add(roll(5)).add(roll(6)).sub(1.5).mul(1.2), roll(7).add(roll(8)).sub(1)]
    const twist = noise(at0.mul(0.8).add(11)).mul(4)
    const flat = spun(vec2(side.mul(pinch), over.mul(0.05)), twist)
    const spread = wane.mul(wane).mul(0.75)
    const at = around(angle, front.add(swell).add(flat.x), flat.y.add(noise(at0.mul(1.1).add(17)).mul(0.62)))
    const packed_ = noise(vec3(angle.mul(5).sub(clock.mul(7)), side.mul(1.6), clock)).mul(0.5).add(0.5)
    const facing = packed_.pow(2).mul(1.5).add(0.22)
    const goes = roll(9).mul(0.6).add(0.12)
    const left = smoothstep(goes.add(0.2), goes, wane).mul(smoothstep(0, 0.12, age))
    return {
      at: carried(at, spread.add(0.035), clock.mul(0.9), 1.1),
      light: mix(swirl.mul(1.15), mix(vec3(rim), lantern, 0.4).mul(1.7), facing.min(1).pow(2)).mul(facing).mul(left),
      size: roll(10).pow(4).mul(0.009).add(0.0116),
      solid: left.mul(0.7),
    }
  })]
  override readonly hush = 0.42
  readonly id = 'murmuration'
  override readonly lifetime = 1.3
  override readonly pace = 0.7
  override readonly reach = 0.95
  readonly title = 'Murmuration'
}
