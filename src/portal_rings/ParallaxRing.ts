import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {abs, cos, fract, mix, sin, smoothstep, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {thread} from './lib/ringNodes.ts'

export default class ParallaxRing extends Halo {
  readonly description = 'Octagonal gates tumble past one another down a tunnel of light. Its mouth rocks from side to side as each gate flies out.'
  readonly id = 'parallax'
  readonly title = 'Parallax'

  protected draw({p, t, rim, swirl}: Field) {
    const shift = vec2(sin(t.mul(6)), cos(t.mul(4))).mul(0.38)
    let light: Node<'vec3'> = vec3(0)
    for (let i = 0; i < 6; i++) {
      const z = fract(t.mul(1.48).add(i / 6))
      const scale = z.pow2().mul(1.08).add(0.38)
      const point = p.sub(shift.mul(z.oneMinus().pow2()))
      const a = z.mul(1.8).sub(t.mul(2.9)).add(0.39)
      const x = abs(point.dot(vec2(cos(a), sin(a))))
      const y = abs(point.dot(vec2(sin(a).negate(), cos(a))))
      const d = x.max(y).max(x.add(y).mul(Math.SQRT1_2)).sub(scale)
      const rail = thread(d, 0.008).add(thread(d.add(scale.mul(0.045)), 0.003).mul(0.58))
      const accent = thread(d.sub(0.023), 0.012).mul(smoothstep(0.27, 0.24, x.min(y).div(scale)))
      const glow = mix(swirl, vec3(0.15, 0.07, 1.75), z).mul(rail.mul(1.8)).add(rim.mul(accent.mul(1.2)))
      light = light.add(glow.mul(smoothstep(0.03, 0.28, z)).mul(smoothstep(1, 0.77, z)))
    }
    return light
  }
}
