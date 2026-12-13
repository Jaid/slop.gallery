import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {dot, exp, float, max, mix, mx_noise_float, mx_worley_noise_vec2, smoothstep, sqrt, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** the brightest color of the tint’s hue */
const brightest = (tint: Node<'color'>) => tint.div(max(tint.r, max(tint.g, tint.b)).max(1e-3))
/**
 * The color lava glows in as hot as `heat` tells, from 0 for cold and black to 1 for white-hot, as bright as it is hot, in the portal’s hue rather than a blackbody’s, as real lava runs from deep red through orange and yellow to white: through a deep, saturated shade of the swirl’s color, that color and the rim’s, which is close to white, to white.
 * The swirl’s color is as bright to the eye whatever its hue, so red and blue lava, whose purest colors are far darker than green’s, glow as brightly; the rim’s keeps the hottest cracks showing against a room the portal lights in its own hue, which the swirl’s alone would hardly add to.
 */
const glowing = (heat: Node<'float'>, swirl: Node<'color'>, rim: Node<'color'>) => {
  const hue = brightest(swirl)
  const even = hue.mul(float(0.6).div(dot(hue, vec3(0.2126, 0.7152, 0.0722)).max(0.05)).clamp(1, 3))
  const shade = mix(mix(hue.pow(vec3(3)).mul(0.85), even, smoothstep(0.15, 0.4, heat)), brightest(rim), smoothstep(0.4, 0.65, heat))
  return mix(shade, vec3(1), smoothstep(0.7, 1, heat)).mul(smoothstep(0.02, 0.35, heat)).mul(heat.mul(3).add(0.3))
}

/** A band of lava in the fusion’s hue wells out of the rim, white-hot at first, then a dark crust forms over it, broken into plates by glowing cracks that cool into deep shades of the hue. */
export default class MoltenRing extends PortalRing {
  readonly description = 'A band of lava wells out of the rim, white-hot at first, then a crust forms over it as it cools, broken into drifting plates by cracks that glow in the portal’s hue, cooling from white through the rim’s pale tint and the swirl’s color to a deep, saturated shade of it, hottest along its rolling front, until it has cooled to black.'
  readonly id = 'molten'
  readonly lifetime = 1.3
  /** for its rolling front */
  override readonly pace = 0.8
  override readonly reach = 0.95
  readonly title = 'Molten'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, it cools to black at once.
    const ending = this.ending(inputs)
    const cooling = age.add(ending.mul(0.8))
    const out = this.travelled(inputs).max(0.02)
    /** across its band, which flows out with it: 0 on the rim, 1 along its front */
    const across = rho.sub(1).div(out)
    const band = smoothstep(-0.02, 0.12, across).mul(smoothstep(1.02, 0.8, across))
    // Its crust breaks into plates, which spread as it flows out and drift as the lava under them flows: cells of a plane, which closes round the ring by itself.
    const point = circle(angle, rho)
    const flow = mx_noise_float(vec3(point.mul(1.2), clock.mul(0.2))).mul(0.25)
    const plates = sqrt(mx_worley_noise_vec2(point.mul(float(3.4).div(out.mul(0.45).add(0.55))).add(flow)))
    const seam = plates.y.sub(plates.x)
    const crusted = smoothstep(0.04, 0.4, cooling)
    const crack = smoothstep(mix(0.6, 0.06, crusted), 0, seam)
    const surface = mx_noise_float(point.mul(9)).mul(0.5).add(0.5)
    const plate = exp(cooling.mul(-5)).mul(surface.mul(0.4).add(0.6))
    const seams = exp(cooling.mul(-1.6)).mul(0.9).add(0.1).mul(float(1).sub(ending))
    const heat = mix(plate, seams, crack).add(bell(across.sub(0.95), 0.08).mul(exp(cooling.mul(-1.2))).mul(0.4)).clamp(0, 1)
    return glowing(heat, swirl, rim).mul(band).mul(smoothstep(0, 0.03, age)).mul(this.left(inputs, 0.75)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
