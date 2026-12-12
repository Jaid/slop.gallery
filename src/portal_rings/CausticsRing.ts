import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {abs, cos, exp, float, mix, sin, smoothstep, sqrt, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** how many times over the waves bend the light on its way down: the more, the finer the net it is gathered into */
const bends = 4
/** how many times the net repeats across a radius, each time a handful of meshes */
const fineness = 0.9
/** how fast the waves run, and with them the net dances */
const dancing = 1.3
/**
 * How brightly the waves gather the light `at` a point on the pool’s floor, in turns of its pattern, as the waves stand at `time`: about 1 along the lines of the net they throw, where they focus it, down to nearly nothing in its meshes.
 * After the water turbulence David Hoskins tuned from joltz’s: every bend shifts where the light of the bend before lands, by waves running at a pace of its own.
 */
const gatheredAt = (at: Node<'vec2'>, time: Node<'float'>) => {
  const spot = at.mul(Math.PI * 2)
  let landed: Node<'vec2'> = spot
  let spread: Node<'float'> = float(1)
  for (let bend = 0; bend < bends; bend++) {
    const wave = time.mul(1 - 3.5 / (bend + 1))
    landed = spot.add(vec2(cos(wave.sub(landed.x)).add(sin(wave.add(landed.y))), sin(wave.sub(landed.y)).add(cos(wave.add(landed.x)))))
    const across = sin(landed.x.add(wave))
    const along = cos(landed.y.add(wave))
    // little where either is nothing, so no division ever is by nothing
    spread = spread.add(abs(across.mul(along)).div(sqrt(across.mul(across).add(along.mul(along)).add(1e-6)).mul(1.235)))
  }
  return float(1.17).sub(spread.div(bends).pow(1.4)).abs()
}

/** Light through rippling water: the wave running out of the rim throws a dancing net of bright lines round the portal, like the one on the floor of a sunlit pool, which rides out with it and calms as the water does. */
export default class CausticsRing extends PortalRing {
  readonly description = 'Light through rippling water: the wave running out of the rim throws a dancing net of bright lines round the portal, like the one on the floor of a sunlit pool, white where the waves focus the light and the swirl’s color in its meshes, brightest just behind the wave, riding out with it and calming as the water does, until it smooths away.'
  readonly id = 'caustics'
  readonly lifetime = 1.3
  /** for the wave throwing it */
  override readonly pace = 0.85
  override readonly reach = 1.1
  readonly title = 'Caustics'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, the water stills at once: the net’s lines soften, spread and are gone.
    const ending = this.ending(inputs)
    const out = this.travelled(inputs)
    const behind = out.add(1).sub(rho)
    // The net rides out with the wave, stretching as it goes.
    const gathered = gatheredAt(circle(angle, rho).mul(float(fineness).div(out.mul(0.3).add(1))), clock.mul(dancing).add(23))
    // Water splits the light a little: blue is gathered into wider lines than red, which fringes them.
    const sharpness = mix(float(1), float(0.3), ending)
    const lines = vec3(gathered.pow(sharpness.mul(10)), gathered.pow(sharpness.mul(8)), gathered.pow(sharpness.mul(6.5)))
    const meshes = gathered.pow(3)
    // It lies between the rim and the wave, fading out ahead of it, and is brightest just behind the wave.
    const band = smoothstep(-0.28, 0.16, behind).mul(smoothstep(0.99, 1.1, rho))
    const swell = bell(behind.sub(0.15), 0.3).mul(0.9).add(exp(behind.max(0).mul(-1.1)).mul(0.6))
    const light = mix(rim, vec3(1), 0.6).mul(lines).mul(sharpness.mul(1.7)).add(swirl.mul(meshes.mul(0.5)))
    return light.mul(band).mul(swell).mul(smoothstep(0, 0.05, age)).mul(this.left(inputs, 0.6)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
