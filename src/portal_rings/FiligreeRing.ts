import type {Field} from './base/PhasedRing.ts'
import type {F, V2} from './lib/patterns.ts'

import {cos, exp, float, fract, log, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {shifted, spun} from './lib/patterns.ts'
import {bell, circle} from './lib/ringNodes.ts'

const times = (a: V2, b: V2) => vec2(a.x.mul(b.x).sub(a.y.mul(b.y)), a.x.mul(b.y).add(a.y.mul(b.x)))
/** The one number the fractal hangs on: nothing at first, so its edge is a circle, then it travels. */
const moved = (t: F) => {
  const heading = t.mul(4.1).add(0.5)
  return circle(heading, smoothstep(0.02, 0.46, t).mul(0.6).add(sin(t.mul(10)).mul(0.05).mul(t)))
}
const turned = (t: F) => t.mul(-0.8)

export default class FiligreeRing extends PhasedRing {
  readonly description = 'A fractal, drawn by a goldsmith. Its edge is a wire no thicker than a hair, however deep it curls. Fine contour lines ripple away from it, and spiraling leaves of enamel fill the inside, each shaded like a little dome. In the end the wire loses its edge, the enamel runs out of its leaves, and both billow out as a golden haze that still remembers the spirals it came from.'
  override readonly hush = 0
  readonly id = 'filigree'
  override readonly lifetime = 1.3
  override readonly reach = 0.8
  readonly title = 'Filigree'
  protected override readonly waning = 0.36

  protected override draw(field: Field) {
    const {front, rho, rim, swirl, t} = field
    const loose = this.misted(field, {
      stir: 0.6,
      wide: 0.9,
    })
    const {air, mist, thick} = loose
    const [q, r] = [loose.p.div(front), loose.rho.div(front)]
    const c = moved(t)
    let z: V2 = spun(q, turned(t)).mul(1.02)
    let slope: F = float(1)
    let steps: F = float(0)
    let ring: F = float(4)
    let crossed: F = float(4)
    let where: F = float(0)
    for (let round = 0; round < 11; round++) {
      const size = z.length()
      const held = step(size, 4)
      const square = times(z, z)
      const next = times(times(square, square), z).add(c)
      slope = mix(slope, slope.mul(size.pow(4)).mul(5), held)
      const [toRing, toCross] = [next.length().sub(0.62).abs(), next.x.abs().min(next.y.abs())]
      where = mix(where, float(round), step(toRing, ring).mul(held))
      ring = ring.min(toRing.add(held.oneMinus().mul(4)))
      crossed = crossed.min(toCross.add(held.oneMinus().mul(4)))
      z = mix(z, next, held)
      steps = steps.add(held)
    }
    const size = z.length().max(1e-4)
    const outside = step(4, size)
    const away = size.mul(log(size).max(0)).div(slope.max(1e-6))
    const depth = steps.sub(log(log(size).max(0.1)).div(Math.log(5)))
    // The wire, and lines that follow it like those of a map.
    const wire = bell(away, mist.mul(0.07).add(0.0042)).mul(outside).mul(mix(1, 0.34, smoothstep(0, 0.3, mist)))
    const lines = cos(log(away.max(1e-5)).mul(7.4).add(t.mul(9))).mul(0.5).add(0.5).pow(9).mul(exp(away.mul(-8.5))).mul(outside)
    const halo = exp(away.mul(-15)).mul(outside)
    const petals = smoothstep(0.17, 0, ring)
    const vein = bell(ring, 0.011).add(bell(crossed, 0.0085).mul(0.6))
    const crowded = smoothstep(2, 7, where)
    const enamel = mix(mix(swirl.mul(0.42), shifted(swirl, 0.7).mul(0.5), fract(where.mul(0.37))), vec3(1.05, 0.55, 0.16).mul(0.55), fract(where.mul(0.61)).mul(petals.pow(2)))
    const gold = mix(vec3(1.35, 0.78, 0.28), vec3(rim), 0.45)
    const leaf = enamel.mul(petals.mul(crowded.mul(-0.45).add(0.95)).add(0.05)).add(gold.mul(vein.mul(crowded.mul(-0.72).add(0.9))))
    const left = air.mul(smoothstep(0, 0.05, t))
    const body = smoothstep(0.985, 1.02, rho).mul(smoothstep(1.85, 1.5, r))
    const inner = outside.oneMinus()
    return {
      cover: inner.mul(0.93).max(exp(away.mul(-3.6)).mul(outside).mul(0.74)).mul(mix(1, 0.5, mist)).mul(body).mul(left),
      light: leaf.mul(inner).add(gold.mul(1.25).add(rim.mul(0.4)).mul(wire.mul(1.5))).add(mix(swirl.mul(1.05), gold, fract(depth.mul(0.23)).mul(0.6)).mul(lines.mul(0.72))).add(swirl.mul(halo.mul(0.4))).mul(thick).mul(body).mul(left),
    }
  }
}
