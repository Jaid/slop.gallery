import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {abs, fract, mix, sin, smoothstep, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, repeat, thread} from './lib/ringNodes.ts'

export default class ReactorRing extends Halo {
  readonly description = 'Three banks of turbine plates spin up in opposite directions and lock together. Current races through the gaps and the vents burn white.'
  readonly id = 'reactor'
  readonly title = 'Reactor'

  protected draw({t, r, angle, swirl}: Field) {
    const lock = smoothstep(0.06, 0.69, t)
    const ignition = bell(t.sub(0.7), 0.07)
    let engine: Node<'vec3'> = vec3(0)
    for (let i = 0; i < 3; i++) {
      const count = 8 + i * 4
      const spin = angle.add(lock.oneMinus().pow2().mul(i === 1 ? 2.5 : -1.7 - 0.43 * i))
      const y = r.sub(0.748 + i * 0.182)
      const x = repeat(spin.add(y.mul(0.48)), count).mul(count / Math.PI)
      const plate = abs(y).mul(12.9).max(abs(x).add(abs(y).mul(2.5)))
      const rail = thread(plate.sub(0.91), 0.047).add(thread(plate.sub(0.79), 0.024))
      const vent = smoothstep(0.68, 0.61, plate).mul(smoothstep(0.26, 0.14, abs(fract(x.mul(6)).sub(0.5))))
      const power = sin(spin.mul(4).add(t.mul(22)).add(i * 2)).mul(0.5).add(0.5).pow(4).add(ignition)
      const color = mix(vec3(0.02, 0.9, 2), swirl.mul(1.42), lock)
      const edge = color.mul(rail).add(vec3(2.5, 0.23, 0.006).mul(vent.mul(power.mul(1.94).add(0.13))))
      engine = engine.add(edge)
    }
    const cross = thread(repeat(angle, 4), 0.007).mul(bell(r.sub(1.21), 0.125))
    return engine.add(vec3(2, 1.4, 0.65).mul(cross.add(thread(r.sub(1.23)).mul(ignition))))
  }
}
