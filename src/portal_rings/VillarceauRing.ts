import {cos, float, floor, fract, hash, mix, mod, sin, smoothstep, step, vec3} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'

import PhasedRing from './base/PhasedRing.ts'
import {shifted} from './lib/patterns.ts'
import {turn} from './lib/ringNodes.ts'

const fibers = 72
const links = 84
/** how wide each of the three nested tori is, as an angle in the fourth dimension, and how fast its circles slide */
const tori = [[0.1, 1.5], [0.2, -1.05], [0.3, 0.75]] as const

export default class VillarceauRing extends PhasedRing {
  readonly description = 'The Hopf fibration, a sphere in four dimensions seen from three. Seventy-two circles of light lie round the portal in three nested rings, and every single one is linked through every other without ever touching it. They slide through one another as it turns in the fourth dimension, then come loose and drift apart.'
  override readonly grains = [this.swarm(fibers * links, mote => {
    const {age, clock, front, index, rim, roll, swirl, t, wane} = mote
    const fiber = floor(float(index).div(links))
    const layer = mod(fiber, tori.length)
    const [spread, slide] = [0, 1].map(which => mix(mix(float(tori[0][which]), float(tori[1][which]), step(0.5, layer)), float(tori[2][which]), step(1.5, layer)))
    const around_ = fiber.div(fibers).mul(turn)
    const own = (salt: number) => hash(fiber.add(salt * 733 + 11))
    const free = smoothstep(own(1).mul(0.35), own(1).mul(0.35).add(0.65), wane)
    const eta = spread.mul(smoothstep(-0.12, 0.3, t)).mul(free.mul(0.85).add(1))
    const at = (step_: number) => {
      const along = float(index).sub(fiber.mul(links)).add(step_).div(links).mul(turn)
      const turned = along.add(around_).add(age.mul(slide)).add(free.mul(own(2).sub(0.5)).mul(0.9))
      const w = sin(eta).mul(sin(along.add(age.mul(0.8))))
      const scale = front.div(w.oneMinus().max(0.2))
      return vec3(cos(eta).mul(cos(turned)), cos(eta).mul(sin(turned)), sin(eta).mul(cos(along.add(age.mul(0.8))))).mul(scale)
    }
    const here = at(0)
    const drift = free.mul(free)
    const hue = fract(fiber.div(fibers).mul(2).add(clock.mul(0.1)))
    const color = mix(swirl.mul(1.2), shifted(swirl, 0.9).mul(1.5), smoothstep(0, 0.5, hue).mul(smoothstep(1, 0.5, hue)))
    // A glint runs round each circle.
    const run = fract(float(index).div(links).sub(clock.mul(0.9)).add(own(3)))
    const glint = smoothstep(0.82, 1, run)
    const near = here.z.mul(1.1).add(0.72).clamp(0.24, 1.25)
    return {
      at: carried(here, drift.mul(0.3), clock.mul(0.35), 0.9),
      light: mix(color, rim, glint.mul(0.75).add(0.1)).mul(glint.mul(2.2).add(0.95)).mul(near).mul(free.oneMinus().pow(1.2)).mul(smoothstep(0, 0.07, age)).mul(roll(1).mul(0.12).add(0.9)),
      size: free.mul(0.007).add(0.0086),
      streak: at(2.7).sub(here),
    }
  })]
  protected override readonly hush = 0.74
  readonly id = 'villarceau'
  override readonly lifetime = 1.3
  override readonly reach = 0.8
  readonly title = 'Villarceau'
  protected override readonly waning = 0.4
}
