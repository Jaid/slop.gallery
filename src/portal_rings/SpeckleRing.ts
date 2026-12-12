import type {RingInputs} from './base/PortalRing.ts'

import {mix, mx_fractal_noise_float, mx_noise_float, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** seconds after its shockwave left the rim, at its lifetime, from which it sputters out */
const sputtering = 0.7

/** A ring of light in the portal’s colors runs out and slows, burning away into broken arcs that glow white-hot at their edges and crumble into specks drifting on out, which sputter out one by one as its life ends. */
export default class SpeckleRing extends PortalRing {
  readonly description = 'A ring of light in the portal’s colors, which burns away from 0.1 s on into broken arcs, white-hot at their edges, crumbling into specks that flicker and drift on out, and sputters out as its life ends: its arcs burn on down past their last flames, and every speck shrinks and sputters out on its own, blinking ever harder and burning whiter as it goes, the faintest first and the brightest last.'
  readonly id = 'speckle'
  readonly lifetime = 1.25
  readonly title = 'Speckle'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, it burns away at once, a white-hot front sweeping through its arcs, and its specks are blown on out.
    const ending = this.ending(inputs)
    const sputtered = this.sputtered(inputs)
    const out = this.travelled(inputs)
    const across = rho.sub(out).sub(1)
    const band = out.mul(0.05).add(0.08)
    const burnt = smoothstep(0.1, 1, age).max(ending)
    const flame = mx_fractal_noise_float(vec3(circle(angle, 3.4), across.mul(5).add(age.mul(1.2))), 3).mul(0.5).add(0.5)
    // Its arcs burn on down past their last flames as it sputters out, which three octaves of noise keep below 1.4.
    const threshold = mix(0.2, 0.85, burnt).add(ending.mul(0.5)).add(sputtered.mul(0.7))
    const alive = smoothstep(threshold, threshold.add(0.08), flame)
    const edge = bell(flame.sub(threshold), 0.035)
    const fire = mix(swirl, rim, 0.5).mul(alive).mul(1.6).add(mix(rim, vec3(1), 0.35).mul(edge).mul(3.5)).mul(bell(across, band))
    // Specks crumble off it and drift on out, flickering.
    const drifted = circle(angle, rho.sub(age.mul(0.25)).sub(ending.mul(0.2)).mul(11))
    const speck = mx_noise_float(vec3(drifted, clock.mul(0.7)))
    // Each speck shrinks to nothing as the cut rises through the peaks of the noise, the faintest first: easing through most of them, which lie between 0.3 and 0.7, then on past the brightest, which noise never lifts past 1.02, as its life ends.
    const cut = smoothstep(0, 1, sputtered).mul(0.35).add(sputtered.pow(8).mul(0.4)).add(0.3)
    // Flickering as they did, they blink on and off ever harder as they go.
    const flickering = mx_noise_float(vec3(drifted, clock.mul(9)))
    const off = mix(-1.2, -0.05, sputtered.sqrt())
    const flicker = flickering.mul(0.4).add(0.8).mul(smoothstep(off, off.add(0.25), flickering))
    const specks = smoothstep(cut, cut.add(0.15), speck).mul(bell(across.sub(0.05), band.mul(3))).mul(burnt.mul(3).min(1)).mul(flicker)
    // They burn whiter as they shrink.
    const hot = mix(mix(rim, vec3(1, 0.85, 0.5), 0.3), vec3(1, 0.95, 0.85), sputtered.mul(0.5))
    return fire.add(hot.mul(specks).mul(4)).mul(this.remains(ending)).mul(strength.div(2))
  }

  /** How far it has sputtered out `age` seconds after its shockwave left the rim: not at all until {@link sputtering} seconds in, evenly on until nothing of it is left as its life ends, both as much later or sooner as its life is longer or shorter than its lifetime. */
  private sputtered({age, life}: RingInputs) {
    const from = sputtering / this.lifetime
    return age.div(life).sub(from).div(1 - from).clamp(0, 1)
  }
}
