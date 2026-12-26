import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {exp, float, floor, hash, mix, mod, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, ridge, shifted, unit} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

const pearls = 22

export default class NecklaceNebulaRing extends PhasedRing {
  protected override readonly beyond = 1.15
  readonly description = 'The Necklace Nebula, a real one in the constellation of the Arrow: a ring of gas with pearls of light strung on it, each with a white heart, a soft glow of its own and a wisp streaming off it. They sway along the string, swell one after another and melt into a wide, glowing mist.'
  readonly id = 'necklace-nebula'
  override readonly lifetime = 1.3
  override readonly pace = 0.9
  override readonly reach = 0.9
  readonly title = 'Necklace Nebula'
  protected override readonly waning = 0.4

  protected override draw(field: Field) {
    const {age, clock, out, rho, rim, swirl, wane} = field
    const {across, air, angle, mist} = this.billowed(field, {
      stir: 0.5,
      wide: 1.2,
    })
    const grown = out.div(this.reach)
    const round = angle.sub(age.mul(0.24)).div(turn).mul(pearls).add(pearls * 4)
    const cell = floor(round)
    let light: V3 = vec3(0)
    let glow: F = float(0)
    for (const next of [-1, 0, 1]) {
      const id = mod(cell.add(next), pearls)
      const own = (salt: number) => hash(id.add(salt * 641 + 3))
      const sway = sin(clock.mul(own(1).mul(3).add(2)).add(own(2).mul(turn)))
      const along = round.sub(cell).sub(next).sub(0.5).sub(own(3).sub(0.5).mul(0.5)).sub(sway.mul(0.07)).mul(rho.mul(turn / pearls))
      const off = across.sub(own(4).sub(0.5).mul(0.11).mul(grown)).add(sway.mul(0.012))
      const swells = smoothstep(own(5).mul(0.5), own(5).mul(0.5).add(0.5), wane)
      const size = own(6).pow(1.5).mul(0.085).add(0.068).mul(grown.mul(0.7).add(0.3)).mul(swells.mul(1.6).add(1))
      const far = vec2(along, off).length()
      const pulse = sin(clock.mul(7).add(own(7).mul(turn))).mul(0.16).add(0.9)
      const heart = bell(far, size.mul(0.4)).mul(swells.oneMinus().mul(3.4).add(0.12)).mul(pulse)
      const orb = bell(far, size).mul(1.05).div(swells.mul(1.1).add(1))
      const shell = bell(far.sub(size.mul(1.5)), size.mul(0.24)).mul(0.24).mul(unit(noise(vec3(along.mul(17), off.mul(17), own(8).mul(40))).mul(1.6)))
      // A wisp streams off its outer side.
      const wisp = bell(along.add(noise(vec3(off.mul(5), own(8).mul(50), clock.mul(0.7))).mul(0.09)), off.max(0).mul(0.22).add(size.mul(0.42))).mul(smoothstep(0, size.mul(1.2), off)).mul(exp(off.max(0).mul(-4.2))).mul(0.5)
      const hue = own(9)
      const color = mix(mix(swirl.mul(1.2), shifted(swirl, 0.72).mul(1.35), smoothstep(0.5, 0.8, hue)), mix(vec3(1.2, 0.4, 0.42), swirl, 0.12), step(0.8, hue))
      light = light.add(mix(rim, vec3(1), 0.6).mul(heart)).add(color.mul(orb.add(shell).add(wisp)))
      glow = glow.max(bell(far, size.mul(2.2)))
    }
    // The string: gas in two fine, knotted strands.
    const lumps = noise(around(angle, 4.2, clock.mul(0.3)))
    const strands = [1, -1].map(side => bell(across.sub(noise(around(angle, 7, side * 3)).mul(0.055)).sub(side * 0.012), mist.mul(0.05).add(0.0085))).reduce((sum, strand) => sum.add(strand))
    const gas = ridge(noise(around(angle, 6, across.mul(5).add(clock.mul(0.3)))), 3).mul(bell(across, 0.17)).mul(0.36).add(bell(across.sub(lumps.mul(0.04)), 0.09).mul(0.2))
    light = light.add(mix(swirl, rim, 0.35).mul(strands.mul(unit(lumps.mul(1.6)).mul(0.36).add(0.1)))).add(swirl.mul(gas.mul(0.85)))
    return {
      cover: bell(across, 0.24).mul(0.52).max(glow.mul(0.62)).mul(air).mul(smoothstep(0.98, 1.14, rho)).mul(smoothstep(0, 0.06, age)),
      light: light.mul(air).mul(smoothstep(0.96, 1.04, rho)),
    }
  }
}
