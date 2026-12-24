import type {Node} from 'three/webgpu'

import {atan, cos, float, fract, fwidth, mix, positionGeometry, sin, smoothstep, step, uv, vec2} from 'three/tsl'

import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import DustOrrery from './aftermaths/DustOrrery.ts'
import Inhalation from './base/Inhalation.ts'

/** Three engraved wheels. Each begins its turn as a scattering of marks. Once their scales line up, they spin down into the swelling ember one by one. Seven planets stay behind on orbits of silver dust and make one last lap, see {@link DustOrrery}. */
export default class Astrolabe extends Inhalation {
  constructor() {
    super('astrolabe', 3)
    this.leave(new DustOrrery)
    const {age, material, radius, story, tint} = this
    const wheel = this.seeds('dial', i => [[0.56, 0.88, 1.34][i], i === 1 ? -1 : 1, i, 6 + i * 3])
    const collapse = this.fallen(wheel.z.div(2))
    const open = smoothstep(0.02, 0.56, story.sub(wheel.z.mul(0.11)))
    const span = wheel.x.mul(float(1).sub(collapse)).mul(float(1.34).sub(open.mul(0.34)))
    material.positionNode = this.right.mul(positionGeometry.x).add(this.upward.mul(positionGeometry.y)).mul(span.mul(2.2))
    const p = uv().sub(0.5).mul(2.2)
    const r = p.length()
    const travel = age.mul(1.1).add(collapse.mul(1.55)).mul(wheel.y)
    const angle = atan(p.y, p.x).add(travel).add(wheel.z)
    const sectors = angle.mul(wheel.w).div(turn)
    const arc = fract(sectors).sub(0.5).mul(turn).div(wheel.w)
    const fine = fwidth(r).mul(0.54).max(0.0026)
    const line = (distance: Node<'float'>) => bell(distance, fine).add(bell(distance, 0.015).mul(0.19))
    // The graduated rim, with a second scale turning against the first and a notch for each new moon.
    const tick = fract(sectors.mul(12)).sub(0.5).abs()
    const division = step(0.77, cos(sectors.mul(turn * 3).add(0.74)))
    const ticks = bell(tick, 0.106).mul(smoothstep(0.982, 0.973, r)).mul(smoothstep(0.935, 0.943, r.add(division.mul(0.048))))
    const gap = smoothstep(0.025, 0.1, arc.abs())
    const rim = line(r.sub(0.99)).add(line(r.sub(0.92)).mul(0.73)).mul(gap).add(ticks)
    const tail = fract(sectors.sub(travel.mul(wheel.w).mul(0.32)))
    const orbit = line(r.sub(0.71)).add(line(r.sub(0.737)).mul(0.42)).mul(tail.pow2())
    const sun = vec2(sin(arc).mul(r), cos(arc).mul(r).sub(0.947))
    const diamond = line(sun.x.abs().add(sun.y.abs().mul(0.61)).sub(0.039))
    const glint = bell(sun.length(), 0.021).mul(3.2).add(bell(sun.length(), 0.064).mul(0.67))
    // Overlapping arcs weave a rosette through the moons of the outer wheel.
    const petal = cos(arc.mul(wheel.w)).mul(0.094)
    const lace = line(r.sub(0.797).add(petal)).add(line(r.sub(0.797).sub(petal))).mul(0.54)
    const moon = vec2(sin(arc).mul(r), cos(arc).mul(r).sub(0.8))
    const crescent = smoothstep(0.06, 0.051, moon.length()).mul(smoothstep(0.049, 0.057, moon.add(vec2(0.026, 0.01)).length()))
    const engraving = mix(lace, crescent.mul(1.45).add(line(moon.length().sub(0.078)).mul(0.46)), step(1.5, wheel.z))
    const dial = mix(this.ink(98, 59, 0.852385), this.ink(90, 76, 1.359956), collapse)
    const stars = mix(tint, this.ink(70, 90, 0.895336), 0.48).mul(diamond.add(glint).add(orbit.mul(1.5)))
    const lit = stars.add(dial.mul(rim.add(engraving)))
    const reveal = smoothstep(0, 0.26, open.sub(sin(sectors.mul(turn)).mul(0.21)).sub(wheel.z.mul(0.06)))
    material.colorNode = lit.mul(reveal).mul(open).mul(smoothstep(radius.mul(0.9), radius.add(0.058), span.mul(r))).mul(collapse.mul(1.6).add(0.88))
  }
}
