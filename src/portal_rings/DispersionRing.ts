import type {Field} from './base/PhasedRing.ts'

import {mix, smoothstep, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, between, noise, ridge, spectral} from './lib/patterns.ts'
import {bell} from './lib/ringNodes.ts'

export default class DispersionRing extends PhasedRing {
  protected override readonly beyond = 1.1
  readonly description = 'What a prism does to white light, played out once. The ring leaves the rim as a single white-hot line, then its colors run at their own speeds and it fans open into a wide, unbroken spectrum, streaked like light through cut glass. In the end each color lets go by itself, one after another.'
  readonly id = 'dispersion'
  override readonly lifetime = 1.3
  override readonly pace = 0.95
  override readonly reach = 0.9
  readonly title = 'Dispersion'
  protected override readonly waning = 0.4

  protected override draw(field: Field) {
    const {age, clock, out, rim, wane} = field
    const {across, angle, mist} = this.billowed(field, {
      stir: 0.26,
      wide: 0.45,
    })
    const opened = smoothstep(0.05, 0.62, age)
    const wide = opened.mul(out.mul(0.62)).add(0.022)
    // The glass isn’t perfect, so some rays come out brighter and bent a little.
    const flaws = noise(around(angle, 15, clock.mul(0.12))).mul(0.6).add(noise(around(angle, 47, clock.mul(0.2).add(3))).mul(0.4))
    const place = across.div(wide).add(flaws.mul(0.045).mul(opened)).add(0.5)
    const color = spectral(place.oneMinus())
    const streaks = ridge(flaws, 3).mul(0.55).add(0.62)
    // Every color goes in its own time, from the outside in.
    const goes = place.oneMinus().clamp(0, 1).mul(0.5)
    const left = smoothstep(goes.add(0.5), goes.add(0.02), wane)
    const white = bell(across, 0.02).mul(opened.oneMinus().pow(2)).mul(3)
    const edge = bell(place.sub(0.5).abs().sub(0.52), 0.02).mul(0.12)
    // A second spectrum, much fainter and the other way round, that no prism is without.
    const second = spectral(across.sub(wide.mul(0.72)).div(wide.mul(0.62))).mul(0.24).mul(opened)
    const inside = between(place, -0.02, 1.02, 0.09)
    return {
      cover: inside.mul(0.8).add(between(across, wide.mul(0.6), wide.mul(1.4), 0.05).mul(0.3)).min(0.86).mul(left).mul(mist.oneMinus().pow(0.7)).mul(smoothstep(0.98, 1.1, field.rho)),
      light: color.mul(mix(1.6, 1.12, opened)).mul(streaks).add(vec3(1).mul(white)).add(rim.mul(edge)).add(second.mul(streaks)).mul(left).mul(mist.oneMinus().pow(0.5)),
    }
  }
}
