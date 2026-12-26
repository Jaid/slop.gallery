import type {Field} from './base/PhasedRing.ts'
import type {F} from './lib/patterns.ts'

import {exp, float, mix, sin, smoothstep, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {bell} from './lib/ringNodes.ts'

export default class CrystalGlassRing extends PhasedRing {
  protected override readonly beyond = 1.2
  readonly description = 'What a cut crystal glass does to a sunbeam on a tablecloth. Nine-fold curves of light with cusps like the point of a heart unfold round the portal, cross into a lace and part again as the glass turns, every line drawn out into a tiny rainbow. In the end the lace draws apart into its colors, softens and billows out as a wide rainbow mist that thins away in the air.'
  override readonly hush = 0
  readonly id = 'crystal-glass'
  override readonly lifetime = 1.3
  override readonly pace = 0.85
  override readonly reach = 1.1
  readonly title = 'Crystal Glass'
  protected override readonly waning = 0.34

  protected override draw(field: Field) {
    const {clock, front, rim, swirl, t} = field
    const {air, angle, mist, rho, thick} = this.misted(field, {stir: 0.5})
    const time = clock.mul(0.9)
    /** Folds of light as one color draws them, which the glass bends a little more or less than another: sharp on one side, soft on the other. */
    const lace = (bend: F) => {
      let sum: F = float(0)
      for (const [index, [cuts, low, high, pace]] of [[9, 0.3, 0.52, 1.1], [9, 0.52, -0.34, -0.8], [18, 0.62, 0.3, 0.6], [9, 0.92, -0.42, 1.5], [18, 0.82, 0.24, -1.2]].entries()) {
        const fold = sin(angle.mul(cuts / 2).add(time.mul(pace)).add(index * 1.3)).abs()
        const reach = front.sub(1).mul(fold.mul(high).add(low)).mul(bend.add(1)).add(1.02)
        const past = rho.sub(reach).mul(high > 0 ? -1 : 1)
        const lit_ = smoothstep(mist.mul(-0.12), mist.mul(0.05).add(1e-3), past).mul(exp(past.max(0).mul(-7.5))).div(past.max(0).mul(mix(90, 24, mist)).add(1).sqrt())
        const cusp = bell(fold, 0.12).mul(exp(past.abs().mul(-12)))
        sum = sum.add(lit_.mul(0.95 - index * 0.09)).add(cusp.mul(0.35))
      }
      return sum
    }
    const apart = mist.mul(0.3).add(0.035)
    const net = vec3(lace(apart), lace(float(0)), lace(apart.negate()))
    const cusps = net.y.sub(1.1).max(0)
    const edge = front.mul(1.2)
    const field_ = smoothstep(edge.add(mist.mul(0.3)), edge.sub(0.3), rho)
    const fades = exp(rho.sub(1).max(0).mul(-0.55))
    const body = smoothstep(0.985, 1.03, field.rho).mul(smoothstep(0, 0.08, t)).mul(air)
    return {
      cover: field_.mul(mix(0.72, 0.4, mist)).mul(body),
      // The glass tints it less and less, so the rainbow comes out.
      light: mix(vec3(0.95), swirl.mul(1.3), mix(0.5, 0.12, mist)).mul(net.mul(0.85)).add(rim.mul(cusps).mul(mist.oneMinus())).mul(fades).mul(field_).mul(thick).mul(body),
    }
  }
}
