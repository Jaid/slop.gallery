import type {FusionTiming} from '#src/lib/gallery/fusion/timing.ts'
import type {Node} from 'three/webgpu'

import {cos, cross, dot, float, fract, mix, positionGeometry, sin, smoothstep, uniform, uv, varying, vec3} from 'three/tsl'

import {inhalationProgress} from '#src/lib/gallery/fusion/intro.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'

const count = 280
const goldenRatio = (Math.sqrt(5) - 1) / 2
const sequence = (i: number, seed: number) => (i * goldenRatio + seed) % 1
/** Seconds on the motes’ own clock by which even the latest streak has landed. */
const duration = 1.4

/** Each mote leaves a curved, forked wake behind its white-hot head. Every point on the wake follows the same flight, just a little later. */
export default class Slipstream extends Inhalation {
  readonly clock = uniform(0)

  constructor() {
    super('slipstream', count, 24)
    const {clock, material, normal, rim, tint} = this
    const seed = this.seeds('moteSeed', i => [sequence(i, 0.17), sequence(i * 7, 0.43), sequence(i * 13, 0.61), sequence(i * 3, 0.89)])
    // Fibonacci sphere: from all along the wall and a little out into the room.
    const axis = this.seeds('moteAxis', i => {
      const y = 1 - (i + 0.5) / count * 2
      const ring = Math.sqrt(1 - y * y)
      const turn = i * Math.PI * (3 - Math.sqrt(5))
      return [Math.cos(turn) * ring, y, Math.sin(turn) * ring, 0]
    }).xyz
    const along = axis.sub(normal.mul(dot(axis, normal))).mul(vec3(1, 0.65, 1))
    const outward = along.add(normal.mul(seed.y.mul(0.5).add(0.15))).normalize()
    const distance = seed.z.mul(2.3).add(1.3)
    const turns = seed.w.mul(2).add(1.5)
    const path = (progress: Node<'float'>) => {
      const angle = progress.mul(turns)
      const offset = outward.mul(float(1).sub(progress).pow(1.7).mul(distance))
      return offset.mul(cos(angle)).add(cross(normal, offset).mul(sin(angle))).add(normal.mul(dot(normal, offset)).mul(float(1).sub(cos(angle))))
    }
    const head = clock.sub(seed.x.mul(0.65)).div(seed.y.mul(0.35).add(0.38)).clamp(0, 1)
    // The head is at 21/24 of the ribbon. Three extra segments round off the tip.
    const at = head.add(positionGeometry.x.sub(0.375).mul(0.158)).clamp(0, 1)
    const center = path(at)
    const velocity = path(at.add(0.002).min(1)).sub(path(at.sub(0.002).max(0)))
    const side = cross(cross(this.right, this.upward), velocity)
    const width = seed.w.mul(0.043).add(0.057)
    material.positionNode = center.add(side.mul(positionGeometry.y.mul(width).div(side.length().max(1e-6))))
    const lit = smoothstep(0, 0.12, head).mul(smoothstep(1, 0.88, head))
    const x = uv().x.div(0.875)
    const y = uv().y.sub(0.5).mul(2)
    const tip = x.sub(1)
    const heat = x.min(1).pow(1.6).mul(smoothstep(1.045, 1, x))
    const spread = float(1).sub(x).max(0).mul(0.42).add(0.073)
    const sparks = bell(fract(x.mul(4.5).sub(seed.x.mul(3))).sub(0.5), 0.092)
    const fork = this.ink(100, 51, 0.597424).mul(bell(y.sub(spread), 0.048)).add(this.ink(92, 72, 0.496028).mul(bell(y.add(spread), 0.048)))
    const pigment = mix(tint, rim, seed.z.mul(0.6))
    const haze = bell(y, 0.37).mul(0.35).add(bell(y, 0.69).mul(0.055))
    const trail = pigment.mul(haze.add(bell(y, x.mul(0.056).add(0.028)).mul(3))).add(fork.mul(sparks.mul(1.2).add(0.64)))
    const ember = bell(tip, 0.039).mul(bell(y, 0.17)).mul(4.4).add(bell(tip, 0.091).mul(bell(y, 0.46)).mul(0.58))
    material.colorNode = trail.mul(heat).add(mix(rim, vec3(1), 0.6).mul(ember)).mul(varying(lit)).mul(smoothstep(1.14, 1.046, x))
  }

  override update(elapsed: number, timing: FusionTiming, radius: number, strength = 1) {
    super.update(elapsed, timing, radius, strength)
    if (this.visible) {
      const progress = inhalationProgress(elapsed, timing, timing.rhythm.gathering[0])
      this.visible = progress > 0
      this.clock.value = progress * duration
    }
  }
}
