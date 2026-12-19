import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {abs, atan, cos, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, thread} from './lib/ringNodes.ts'

export default class SaturnRing extends Halo {
  readonly description = 'A tilted disk of ice and dust sweeps across the portal, vanishing behind it. Little moons race through the gaps between bands.'
  readonly id = 'saturn'
  readonly title = 'Saturn'

  protected draw({r, p, t, swirl, rim}: Field) {
    // Deproject into the ring plane. In front the ice passes across the disc, behind it the bands end at the limb.
    const tilt = sin(t.mul(5)).mul(0.34).sub(0.3)
    const lean = sin(t.mul(3)).mul(0.31).add(0.18)
    const q = vec2(p.dot(vec2(cos(tilt), sin(tilt))), p.dot(vec2(sin(tilt).negate(), cos(tilt))).div(lean))
    const d = q.length()
    const a = atan(q.y, q.x)
    const face = step(q.y, 0)
    const side = face.add(face.oneMinus().mul(smoothstep(0.43, 0.55, r)).mul(0.71))
    const lane = d.sub(sin(a.sub(t.mul(4))).mul(0.012))
    const rock = sin(lane.mul(137)).mul(0.24).add(sin(lane.mul(52)).mul(0.29)).add(0.65)
    const ice = bell(lane.sub(0.856), 0.095).add(bell(lane.sub(1.087), 0.029)).add(bell(lane.sub(1.17), 0.045).mul(0.39))
    const broken = ice.mul(smoothstep(0.015, 0.025, abs(lane.sub(0.89))))
    const dusty = mix(vec3(1.47, 0.57, 0.19), swirl, smoothstep(0.81, 1.07, d))
    const light = dusty.mul(rock.mul(broken)).add(rim.mul(thread(lane.sub(1.008)).add(thread(lane.sub(1.29), 0.003))))
    let moons: Node<'vec3'> = vec3(0)
    for (const [radius, speed, size] of [[0.66, 6, 0.035], [0.994, 4.8, 0.072], [1.32, 3.6, 0.048]]) {
      const spin = t.mul(speed).add(radius * 15)
      const delta = q.sub(vec2(cos(spin), sin(spin)).mul(radius)).mul(vec2(1, lean)).div(size)
      const crescent = delta.length().pow2().oneMinus().max(0).sqrt().sub(delta.x).add(delta.y.mul(0.5)).max(0)
      moons = moons.add(rim.mul(crescent).mul(smoothstep(1.05, 0.9, delta.length())))
    }
    return light.add(moons).mul(side)
  }
}
