import type {RingInputs} from './PortalRing.ts'
import type {Node} from 'three/webgpu'

import {smoothstep} from 'three/tsl'

import {circle} from '../lib/ringNodes.ts'
import PortalRing from './PortalRing.ts'

export type Field = RingInputs & {
  /** Coordinates in units of the ring’s moving radius. */
  p: Node<'vec2'>
  r: Node<'float'>
  /** The age of the ring as a fraction of its life. */
  t: Node<'float'>
}
/** A drawing in the moving ring’s frame. Leave room inside the glow for ornaments out to 1.6 radii. */
export default abstract class Halo extends PortalRing {
  readonly lifetime = 1.3
  override readonly reach = 0.8

  protected abstract draw(field: Field): Node<'vec3'>

  glow(inputs: RingInputs) {
    const {age, angle, life, rho, strength} = inputs
    const r = rho.div(this.travelled(inputs).add(1))
    const t = age.div(life.max(0.001)).saturate()
    const envelope = smoothstep(0, 0.045, t).mul(this.left(inputs, 0.88)).mul(this.ending(inputs).oneMinus())
    return this.draw({
      ...inputs,
      p: circle(angle, r),
      r,
      t,
    }).mul(envelope).mul(strength.mul(0.5))
  }
}
