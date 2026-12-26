import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {cos, mix, smoothstep, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, shifted, unit, whirled} from './lib/patterns.ts'
import {bell} from './lib/ringNodes.ts'

/** What a hoop looks like past the portal: dimmer and hidden by its disc on the far side. */
const seenPast = (rho: F) => smoothstep(0.98, 1.04, rho).mul(0.5)

export default class ContactRing extends PhasedRing {
  protected override readonly beyond = 1.4
  readonly description = 'The machine from Contact, built out of light. Three wide hoops start to turn, slow enough to follow, one inside the other. They pick up speed until your eye loses them, first veils, then a globe of pure glow with no hoop in it anymore, which lets go in one soft wave that rolls out into the room.'
  protected override readonly hush = 0.5
  readonly id = 'contact'
  override readonly lifetime = 1.3
  override readonly pace = 0.95
  override readonly reach = 0.8
  readonly title = 'Contact'
  protected override readonly waning = 0.6

  protected override draw(field: Field) {
    const {age, clock, out, rho, rim, swirl, t, wane} = field
    // The angle they have come round grows with the fourth power of time.
    const speed = smoothstep(0, 0.62, t)
    const come = t.mul(3.6).add(t.pow(4).mul(120))
    const swells = wane.pow(0.8)
    let light: V3 = vec3(0)
    for (const [index, [axle, share, hand, violet]] of ([[0.5, 1, 1, 0], [1.9, 0.7, -1, 0.6], [2.9, 0.42, 1, 0.9]] as const).entries()) {
      const size = out.mul(share).mul(1.02).add(1.07).mul(swells.mul(0.16).add(1))
      const blurred = smoothstep(0.42, 0.62, t)
      const {far, near} = whirled(field.p, {
        axle: age.mul(hand * 0.6).add(axle),
        fade: speed.pow(2).mul(0.9).add(0.045).add(blurred.mul(2.4)),
        hand,
        size,
        tumbled: come.mul(1 + index * 0.16).mul(hand).add(index * 0.9 + 0.5),
        width: 0.02,
      })
      const color = mix(swirl.mul(1.15), shifted(swirl, 0.86).mul(1.45), violet)
      const hoop = blurred.oneMinus()
      const veil = mix(0.6, 0.26, blurred)
      light = light
        .add(color.mul(near.fan.mul(veil)).add(mix(color, rim, 0.7).mul(near.line.mul(hoop).mul(1.55))))
        .add(color.mul(far.fan.mul(mix(0.42, 0.2, blurred))).add(mix(color, rim, 0.6).mul(far.line.mul(hoop).mul(1.1))).mul(seenPast(rho)))
    }
    const size = out.mul(1.02).add(1.07)
    const u = rho.div(size)
    // The globe they turn into, and the wave it lets go in.
    const charged = smoothstep(0.4, 0.62, t).mul(wane.oneMinus().pow(1.6))
    const shimmer = unit(noise(around(field.angle, 3.1, rho.mul(2.6).sub(clock.mul(2.4)))).mul(1.4)).mul(0.5).add(0.62)
    const globe_ = smoothstep(1.05, 0.95, u).mul(u.pow(6).mul(0.95).add(0.05)).mul(shimmer).mul(charged)
    const wave = u.sub(swells.mul(0.3).add(1))
    const rolls = bell(wave, swells.mul(0.13).add(0.02)).mul(smoothstep(0, 0.05, wane)).mul(wane.oneMinus().pow(1.2)).mul(shimmer).mul(1.5)
    const ripples = cos(wave.mul(46)).mul(0.5).add(0.5).pow(3).mul(bell(wave.add(0.12), 0.17)).mul(smoothstep(0, 0.1, wane)).mul(wane.oneMinus().pow(1.8)).mul(0.62)
    const ball = smoothstep(1.01, 0.98, u).mul(smoothstep(0.99, 1.05, rho))
    const body = smoothstep(0.99, 1.04, rho)
    return {
      cover: ball.mul(0.6).max(rolls.mul(0.6).min(0.7)).mul(wane.oneMinus()),
      light: light.mul(wane.oneMinus().pow(2.2)).add(mix(swirl, rim, 0.42).mul(globe_).mul(body)).add(mix(swirl.mul(1.2), rim, 0.3).mul(rolls.add(ripples)).mul(body)),
    }
  }
}
