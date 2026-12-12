import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {abs, atan, cos, exp, float, mix, mx_noise_float, sin, smoothstep, sqrt, step, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {circle} from './lib/ringNodes.ts'

/** how far the disk is tipped toward the viewer, as the cosine of its inclination: nearly edge on, so it crosses the hole as a band */
const tilt = 0.3
/** where the disk begins, in radii in its own plane: its innermost stable orbit, a little way out of the rim */
const innermost = 1.12
/** radians a second the gas orbits at the disk’s inner edge, slower further out by the radius to the power of −1.5, as planets orbit a star */
const spin = 6
/** how far out of the rim the arcs of the far side’s light bent round the hole begin, in radii */
const lensing = 1.06
/** how much of the disk’s color is the portal’s, the rest the glow of gas as hot as it is */
const tinted = 0.3
/** The color of gas glowing as hot as it is `across` the disk, from blue-white at its inner edge over white and gold to a deep red at its outer. */
const blackbody = (across: Node<'float'>) => mix(mix(mix(vec3(0.75, 0.85, 1), vec3(1, 0.97, 0.9), smoothstep(0, 0.15, across)), vec3(1, 0.72, 0.32), smoothstep(0.12, 0.45, across)), vec3(0.85, 0.22, 0.08), smoothstep(0.45, 1, across))
/** How bright the gas `radius` radii out in the disk’s plane glows at its azimuth `azimuth`, `age` seconds after the disk formed: thin streaks wound into trailing spirals, as the inside orbits faster than the outside, and clumps among them. */
const gasAt = (azimuth: Node<'float'>, radius: Node<'float'>, age: Node<'float'>) => {
  const swept = azimuth.sub(age.mul(spin).mul(radius.max(0.5).pow(-1.5)))
  const ridges = float(1).sub(abs(mx_noise_float(vec3(circle(swept, 1.6), radius.mul(22)))))
  const clumps = mx_noise_float(vec3(circle(swept, 3.4), radius.mul(6))).mul(0.5).add(0.5)
  return ridges.mul(ridges).mul(ridges).mul(ridges).mul(clumps.mul(1.2).add(0.3)).add(clumps.mul(0.25))
}
/** How bright gas `toward` the viewer glows, from 1 on the left, where it rushes toward the viewer, to −1 on the right, where it recedes: Doppler beaming. */
const beamed = (toward: Node<'float'>) => toward.mul(0.42).add(1).pow(3)

/** The portal turns black hole, as seen nearly edge on: a blazing accretion disk whirls out of it, crossing in front of it as a band, the light of its far side bent over and under it into arcs hugging the hole, one side blazing as it rushes toward you and the other dim and red. */
export default class AccretionRing extends PortalRing {
  readonly description = 'The portal turns black hole, seen nearly edge on: a blazing accretion disk whirls out of it, crossing in front of it as a band, the light of its far side bent up over the hole into a broad arc and under it into a thin one, blue-white inside and cooling through gold to a deep red outside, tinged with the portal’s colors, its gas wound into spiral streaks, the left side blazing as it rushes toward you and the right dim and reddened as it recedes, until it drains into the hole.'
  readonly id = 'accretion'
  readonly lifetime = 1.25
  /** for the disk’s outer edge, sideways */
  override readonly pace = 0.8
  override readonly reach = 0.85
  readonly title = 'Accretion'

  glow(inputs: RingInputs) {
    const {age, angle, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, the disk drains into the hole: its outer edge and its arcs fall in.
    const ending = this.ending(inputs)
    const out = this.travelled(inputs).mul(float(1).sub(ending.mul(0.85)))
    const outer = out.add(innermost + 0.04)
    const grown = out.div(this.reach).min(1)
    /** the disk’s color `across` it, its hot gas tinged with the portal’s colors, bluer where it rushes toward the viewer and redder where it recedes */
    const colorAt = (across: Node<'float'>, toward: Node<'float'>) => {
      const heat = mix(blackbody(across), mix(rim, swirl, smoothstep(0, 1, across)), tinted)
      return mix(heat.mul(vec3(1, 0.55, 0.38)), mix(heat, vec3(0.85, 0.92, 1), 0.3), toward.mul(0.5).add(0.5))
    }
    // The disk itself, tipped nearly edge on: the point where it lies in its own plane, its near half crossing in front of the hole, its far half hidden behind it.
    const x = cos(angle).mul(rho)
    const y = sin(angle).mul(rho)
    const deep = y.div(tilt)
    const radius = sqrt(x.mul(x).add(deep.mul(deep)))
    const azimuth = atan(deep, x)
    const across = radius.sub(innermost).div(outer.sub(innermost))
    const profile = smoothstep(-0.04, 0.08, across).mul(exp(across.max(0).mul(-2))).mul(smoothstep(1.05, 0.7, across))
    const hidden = step(0, y).mul(float(1).sub(smoothstep(0.97, 1.02, rho)))
    const toward = cos(azimuth).negate()
    const disk = colorAt(across, toward).mul(profile).mul(gasAt(azimuth, radius, age)).mul(beamed(toward)).mul(float(1).sub(hidden))
    // The far side’s light bent round the hole: a broad arc hugging it above, and a thin one below.
    const up = sin(angle)
    const width = mix(0.1, 0.42, smoothstep(-1, 1, up)).mul(grown).add(0.01)
    const arcAcross = rho.sub(lensing).div(width)
    const arcProfile = smoothstep(-0.12, 0.12, arcAcross).mul(exp(arcAcross.max(0).mul(-2.2))).mul(smoothstep(1.1, 0.6, arcAcross))
    const arcRadius = arcAcross.max(0).mul(outer.sub(innermost)).add(innermost)
    const arcToward = cos(angle).negate()
    const arcs = colorAt(arcAcross, arcToward).mul(arcProfile).mul(gasAt(angle, arcRadius, age)).mul(beamed(arcToward)).mul(smoothstep(-0.9, 0.6, up).mul(0.75).add(0.25))
    const light = disk.mul(2.6).add(arcs.mul(2.4))
    return light.mul(smoothstep(0, 0.08, age)).mul(this.left(inputs, 0.65)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
