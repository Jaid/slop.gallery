import type {RingInputs} from './base/PortalRing.ts'

import {abs, dot, exp, float, mix, mx_noise_float, smoothstep, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** seconds after its shockwave left the rim, at its lifetime, from which it dissolves into the air */
const dissolving = 0.4
/** how much further out than its shock front came its mist billows by the time it is gone, as a share */
const billowing = 0.55

/** A kilonova, two neutron stars colliding: a shell of tangled glowing filaments blows out of the rim, teal at its shock front and red behind it, like the Veil Nebula, then softens into a mist that billows on out and dissolves into the air. */
export default class KilonovaRing extends PortalRing {
  readonly description = 'Two neutron stars collide: a flash, then a shell of tangled, glowing filaments blows out of the rim like the Veil Nebula’s, teal in the swirl’s color along its broken shock front and red in the rim’s behind it, its strands writhing as it expands, until they soften into a pale mist that billows on out and thins away into the air in drifting patches.'
  readonly id = 'kilonova'
  readonly lifetime = 1.3
  /** for its shock front */
  override readonly pace = 0.85
  override readonly reach = 1.15
  readonly title = 'Kilonova'

  glow(inputs: RingInputs) {
    const {age, angle, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, it dissolves into the air at once.
    const ending = this.ending(inputs)
    /** how far it has dissolved into the air: 0 while its filaments are sharp, 1 once nothing of it is left */
    const misted = float(1).sub(this.left(inputs, dissolving)).max(ending)
    const out = this.travelled(inputs).max(0.02)
    /** across its shell, which expands with it and billows on out as it dissolves: 0 on the rim, 1 at its shock front */
    const across = rho.sub(1).div(out.mul(misted.mul(billowing).add(1)))
    // Its filaments are tangled, ridges of noise drawn out round it and bent by more of it, stirred ever harder as they dissolve.
    const eddies = mx_noise_float(vec3(circle(angle, 2.1), across.mul(2.2).add(7.3).sub(misted.mul(0.8))))
    const warp = eddies.mul(misted.mul(0.9).add(0.6))
    const stirred = age.mul(0.4).add(misted.mul(0.7))
    const strand = (scale: number, salt: number) => float(1).sub(abs(mx_noise_float(vec3(circle(angle.add(warp.mul(0.25)), scale), across.mul(scale * 2.4).add(warp).add(stirred).add(salt)))))
    // As they dissolve, they soften and spread into wisps of mist, as bright all over as the sharp strands were along their ridges.
    const strands = strand(2.6, 0).pow(mix(7, 1.6, misted)).add(strand(5.4, 3.7).pow(mix(9, 2.4, misted)).mul(0.6)).mul(mix(3.2, 0.7, misted.sqrt()))
    // Its edges fray as the mist billows, so no circle shows round it.
    const ragged = across.add(eddies.mul(misted.mul(0.3)))
    const shell = smoothstep(misted.mul(-0.35).add(0.35), 0.8, ragged).mul(smoothstep(misted.mul(0.45).add(1.06), misted.mul(-0.3).add(0.92), ragged))
    // The air thins it out in drifting patches, soft at their edges, which spread until nothing is left.
    const thinning = misted.mul(1.25)
    const air = smoothstep(thinning.sub(0.75), thinning.sub(0.1), eddies.mul(0.5).add(0.5))
    const haze = bell(across.sub(0.7), misted.mul(0.35).add(0.35)).mul(misted.mul(0.35).add(0.12))
    // Its broken shock front blurs and fades first.
    const front = bell(across.sub(1).mul(out), misted.mul(0.05).add(0.012)).mul(mx_noise_float(vec3(circle(angle, 6), age.mul(2))).mul(0.5).add(0.6)).mul(smoothstep(0.5, 0, misted))
    const red = mix(rim, vec3(1, 0.32, 0.42), 0.55)
    const teal = mix(swirl, vec3(0.35, 0.9, 1), 0.45)
    const glowing = mix(teal, red, smoothstep(0.95, 0.55, across))
    // Its colors pale as it thins into mist.
    const color = mix(glowing, vec3(dot(glowing, vec3(0.2126, 0.7152, 0.0722)).mul(1.15)), misted.mul(0.55))
    // It goes off in a flash at the rim.
    const flash = mix(rim, vec3(1), 0.5).mul(exp(age.mul(-10)).mul(bell(rho.sub(1), out.mul(0.6).add(0.08))).mul(2))
    const light = color.mul(strands.add(haze)).mul(shell).mul(air).add(mix(teal, vec3(1), 0.5).mul(front.mul(2))).add(flash)
    return light.mul(smoothstep(1, 1.04, rho)).mul(smoothstep(0, 0.03, age)).mul(float(1).sub(misted).sqrt()).mul(this.remains(ending)).mul(strength.div(2))
  }
}
