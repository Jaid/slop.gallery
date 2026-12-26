import type {Field} from './base/PhasedRing.ts'
import type {F} from './lib/patterns.ts'

import {exp, floor, hash, log, mix, sin, smoothstep, step, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise} from './lib/patterns.ts'
import {bell} from './lib/ringNodes.ts'

/** how many cells of the burning gas fit round the ring */
const cells = 26

export default class DetonationRing extends PhasedRing {
  readonly description = 'A detonation. Its front is a crown of blinding points that race sideways, collide and part again, and like on a sheet of soot they leave their tracks behind: a net of fish scales that glows on and burns out scale by scale.'
  readonly id = 'detonation'
  override readonly lifetime = 1.15
  override readonly reach = 1.7
  readonly title = 'Detonation'

  protected override draw({across, angle, rho, rim, swirl, t}: Field) {
    // Points running one way and the other leave two families of curves, which wander as no two cells are the same.
    const wander = noise(around(angle, 2.4, rho.mul(1.7))).mul(1.7).add(noise(around(angle, 6.5, rho.mul(4))).mul(0.6))
    const climb = log(rho.max(0.2)).mul(cells * 0.92)
    const [one, other] = [angle.mul(cells / 2).add(climb).add(wander), angle.mul(-cells / 2).add(climb).add(wander.mul(0.8))]
    const track = (phase: F) => sin(phase).abs()
    const [a, b] = [track(one), track(other)]
    const behind = across.negate().max(0)
    const width = behind.mul(0.09).add(0.05)
    const net = bell(a, width).add(bell(b, width))
    const passed = step(across, 0)
    const cooling = exp(behind.mul(-1.7))
    const crossing = bell(a, 0.3).mul(bell(b, 0.3))
    const crown = bell(across.add(sin(one).mul(sin(other)).mul(0.03)), 0.02)
    // Scale by scale, the oldest first.
    const scale = floor(one.div(Math.PI)).add(floor(other.div(Math.PI)).mul(57))
    const goes = hash(scale.add(4000)).mul(0.36).add(smoothstep(0.1, 1.7, rho.sub(1)).mul(0.3)).add(0.3)
    const lit = smoothstep(goes.add(0.16), goes, t)
    const flash = bell(t.sub(goes), 0.035).mul(smoothstep(1, 0.4, a.max(b)))
    const gas = smoothstep(0.1, 0.9, a.mul(b)).mul(0.13)
    return mix(swirl.mul(1.3), rim.mul(2.2), cooling.pow(3)).mul(net.mul(cooling.mul(0.6).add(0.55)).add(gas)).mul(passed).mul(lit).add(mix(rim, vec3(1), 0.55).mul(crown.mul(crossing.mul(6).add(0.75)))).mul(smoothstep(1, 0.86, t)).add(swirl.mul(flash).mul(passed).mul(0.8))
  }
}
