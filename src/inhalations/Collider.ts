import type {Node} from 'three/webgpu'

import {cos, cross, fract, mix, sin, smoothstep, uv, vec3} from 'three/tsl'

import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation, {roll} from './base/Inhalation.ts'

const strands = 23
const tracks = 132

/** Two particle beams rush around a figure eight. They meet in a flash and spray a fan of curling particle tracks. */
export default class Collider extends Inhalation {
  constructor() {
    super('collider', 2 * strands + tracks, 48)
    const {age, material, tint, rim} = this
    const id = this.seeds('beam', i => [i % 2 ? 1 : -1, Number(i >= 2 * strands), roll(i, 2), roll(i, 3)])
    const mark = this.seeds('collision', i => [roll(i, 4) * turn, roll(i, 5), roll(i, 6), roll(i, 7)])
    // The beams complete their third lap when Vacuum snaps open, 60.7% through Collider’s particle clock.
    const travel = age.div(0.607).saturate()
    const hit = smoothstep(0.577, 0.628, age)
    const q = uv().x
    const curve = (u: Node<'float'>) => {
      const a = u.mul(Math.PI)
      const x = sin(a).mul(1.35).add(mark.y.sub(0.5).mul(0.096)).mul(id.x)
      const y = sin(a.mul(2)).mul(0.51).add(mark.z.sub(0.5).mul(0.084))
      const z = sin(a.mul(2)).mul(0.38).add(mark.w.sub(0.5).mul(0.18))
      const ring = this.at(x, y, z)
      // A charged particle in a magnetic field leaves an arc. Short-lived particles curl up the tightest.
      const sweep = mark.w.pow2().mul(5.1).add(0.39)
      const theta = id.x.mul(sweep).mul(u)
      const radius = mark.y.mul(1.1).add(0.68).div(sweep)
      const direction = mark.x.add(theta.mul(0.5))
      const track = this.at(cos(direction), sin(direction), mark.z.sub(0.5)).mul(sin(theta.mul(0.5)).mul(2).mul(radius))
      return mix(ring, track, id.y)
    }
    const point = curve(q)
    const width = id.y.mul(-0.023).add(0.058)
    const side = cross(cross(this.right, this.upward), curve(q.add(0.001)).sub(point)).normalize()
    material.positionNode = point.add(side.mul(uv().y.sub(0.5).mul(width)))
    const pass = fract(travel.mul(travel).mul(2).add(travel).sub(q))
    const d = uv().y.sub(0.5)
    const beam = bell(pass, 0.16).mul(1.3).add(0.054).mul(smoothstep(0.06, 0.19, age)).mul(hit.oneMinus())
    const head = smoothstep(0.57, mark.z.mul(0.21).add(0.76), age)
    const tail = smoothstep(0.022, -0.031, q.sub(head)).mul(smoothstep(0.95, 0.67, age.sub(q.mul(0.11))))
    const charge = tail.add(bell(q.sub(head), 0.022).mul(3)).mul(hit).mul(id.z.mul(1.6).add(0.35))
    const color = mix(vec3(0.064, 0.38, 2.8), vec3(2.83, 0.24, 0.022), id.x.mul(0.5).add(0.5))
    const stroke = color.mul(bell(d, 0.116)).add(rim.mul(bell(d, 0.057))).add(tint.mul(bell(d, 0.29).mul(0.27)))
    material.colorNode = stroke.mul(mix(beam, charge, id.y))
  }
}
