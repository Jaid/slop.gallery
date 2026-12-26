import type {Field} from './base/PhasedRing.ts'
import type {F} from './lib/patterns.ts'

import {atan, cos, mix, sin, smoothstep} from 'three/tsl'

import {carried} from '#src/inhalations/lib/carried.ts'

import PhasedRing from './base/PhasedRing.ts'
import {around, fbm, noise, ridge, stirred, unit} from './lib/patterns.ts'
import {turn} from './lib/ringNodes.ts'

export default class VortexRingRing extends PhasedRing {
  protected override readonly beyond = 0.4
  readonly description = 'A smoke ring as heavy as smoke: a thick, dense torus that rolls over itself, its layers wound up like a jelly roll, lit by the portal from inside and dark on the far side. It loses its hold as it slows, pulls out into threads and thins away.'
  override readonly grains = [this.swarm(5000, mote => {
    const {clock, front, out, rim, roll, share, swirl, wane} = mote
    const angle = share.mul(turn)
    const round = roll(1).mul(turn).add(clock.mul(-4))
    const wide = this.width(out)
    const goes = roll(2).mul(0.5).add(0.12)
    const free = wane.sub(goes).max(0)
    const tube = wide.mul(roll(3).mul(0.25).add(0.85))
    return {
      at: carried(around(angle, front.add(cos(round).mul(tube)), sin(round).mul(tube)), free.mul(0.55), clock.mul(0.7), 1.2),
      light: mix(swirl.mul(1.2), rim.mul(1.6), cos(round).negate().mul(0.5).add(0.5)).mul(smoothstep(0, 0.1, free)).mul(smoothstep(0.42, 0.05, free)).mul(0.9),
      size: 0.013,
      solid: 0.25,
    }
  })]
  readonly id = 'vortex-ring'
  override readonly lifetime = 1.3
  override readonly pace = 0.7
  override readonly reach = 1
  readonly title = 'Vortex Ring'

  protected override draw({across, age, angle, clock, out, rho, rim, swirl, wane}: Field) {
    const wide = this.width(out)
    const wander = noise(around(angle, 2.2, clock.mul(0.5))).mul(0.04).add(noise(around(angle, 5, clock.mul(0.8))).mul(0.018))
    const s = across.sub(wander).div(wide)
    const bulge = s.mul(s).oneMinus().max(0).sqrt()
    /** how far round the tube, from its inner side over its front to its outer side */
    const over = atan(bulge, s)
    // It rolls forward through the middle and back outside, layers over layers.
    const rolling = over.mul(1.15).sub(age.mul(5.5))
    const at = stirred(around(angle, 4.6, rolling), 0.34, 1.3)
    const sheets = unit(fbm(at, 4).mul(1.35))
    const threads = ridge(noise(around(angle.add(rolling.mul(0.06)), 11, rolling.mul(3.3))), 4)
    const density = sheets.mul(0.7).add(threads.mul(0.35)).mul(smoothstep(1.02, 0.55, s.abs()))
    const gone = wane.mul(0.95)
    const body = smoothstep(gone.add(0.1), gone.add(0.42), density.add(bulge.mul(0.24)))
    // The portal lights it from the middle of the ring.
    const lit_ = s.mul(-0.62).add(0.42).clamp(0, 1).pow(1.35).add(threads.mul(0.24)).mul(sheets.mul(0.85).add(0.3))
    const color = mix(mix(swirl.mul(0.05), swirl.mul(0.62), smoothstep(0, 0.45, lit_)), rim.mul(1.35), smoothstep(0.35, 1, lit_))
    return {
      cover: body.mul(0.92).mul(smoothstep(0.97, 1.05, rho)),
      light: color.mul(body).mul(smoothstep(0.97, 1.05, rho)),
    }
  }

  private width(out: F) {
    return out.mul(0.15).add(0.13)
  }
}
