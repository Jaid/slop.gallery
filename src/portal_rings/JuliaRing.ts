import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {cos, float, log, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell} from './lib/ringNodes.ts'

/** how often a point is sent through z⁵ + c, enough for the filaments to come out a pixel thin */
const rounds = 9
const times = (a: Node<'vec2'>, b: Node<'vec2'>) => vec2(a.x.mul(b.x).sub(a.y.mul(b.y)), a.x.mul(b.y).add(a.y.mul(b.x)))

export default class JuliaRing extends Halo {
  readonly description = 'The rim is a fractal: a perfect circle until its one number starts to move. Its edge crinkles, sprouts spirals upon spirals and unrolls into lace.'
  readonly id = 'julia'
  readonly title = 'Julia'

  protected draw({p, r, rim, swirl, t}: Field) {
    // The Julia set of z⁵ + 0 is the unit circle. Everything follows from moving c.
    const heading = t.mul(4.1).add(0.5)
    const c = vec2(cos(heading), sin(heading)).mul(smoothstep(0, 0.42, t).mul(0.62).add(sin(t.mul(10)).mul(0.06).mul(t)))
    const spin = t.mul(-0.8)
    let z: Node<'vec2'> = vec2(p.x.mul(cos(spin)).sub(p.y.mul(sin(spin))), p.x.mul(sin(spin)).add(p.y.mul(cos(spin)))).mul(1.02)
    let slope: Node<'float'> = float(1)
    let steps: Node<'float'> = float(0)
    let trap: Node<'float'> = float(4)
    for (let i = 0; i < rounds; i++) {
      // Whatever escaped stays put, or it would overflow a round later.
      const size = z.length()
      const held = step(size, 3)
      const square = times(z, z)
      const next = times(times(square, square), z).add(c)
      slope = mix(slope, slope.mul(size.pow(4)).mul(5), held)
      trap = trap.min(next.length().sub(0.66).abs().add(held.oneMinus().mul(4)))
      z = mix(z, next, held)
      steps = steps.add(held)
    }
    const size = z.length().max(1e-4)
    const out = step(3, size)
    /** how far outside the set the point lies, in radii */
    const away = size.mul(log(size).max(0)).div(slope.max(1e-6))
    const depth = steps.sub(log(log(size).max(0.1)).div(Math.log(5)))
    const hue = depth.mul(1.7).sub(t.mul(9))
    const flame = mix(swirl.mul(1.7), vec3(2.7, 0.8, 0.1), sin(hue).mul(0.5).add(0.5))
    const lace = mix(flame, vec3(0.4, 0.12, 2.6), sin(hue.mul(0.5).add(1.6)).mul(0.5).add(0.5).pow(2))
    const edge = bell(away, 0.0065).mul(1.25).add(bell(away, 0.03).mul(0.55)).add(bell(away, 0.15).mul(0.3)).mul(out)
    // Inside, each point spirals into one of the set’s eyes. The closest it ever comes to a circle draws their petals.
    const petals = bell(trap, 0.011).mul(1.1).add(bell(trap, 0.06).mul(0.36)).mul(out.oneMinus()).mul(smoothstep(0.42, 0.68, r))
    return lace.mul(edge).add(rim.mul(bell(away, 0.0035).mul(out).mul(0.5))).add(mix(swirl, vec3(0.35, 0.2, 2.2), r.sub(0.5).mul(2).saturate()).mul(petals)).mul(smoothstep(1.75, 1.4, r))
  }
}
