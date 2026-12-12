import type {RingInputs} from './base/PortalRing.ts'

import {abs, float, mix, mx_noise_float, sin, smoothstep, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle} from './lib/ringNodes.ts'

/** how far across the iris its collarette lies, the ragged seam between the zone round the pupil and the rest of it: 0 on the pupil’s edge, 1 at the iris’s outer edge */
const collarette = 0.4
/** where on the eye the window it mirrors shows, in radians: high on the left, like the Eclipse’s diamond */
const mirroredAt = 2.3
/** how far the mirrored window leans from upright on the screen, in radians */
const leaning = 0.3
/** seconds the iris takes to appear around the unobstructed portal */
const appearing = 0.05
/** how far through its life its lids begin to fall shut, and by when they have */
const falling = [0.82, 0.97] as const

/** An iris unfurls from the portal’s rim, the portal its pupil. Only as it fades do the lids blink shut over both. */
export default class IrisRing extends PortalRing {
  readonly description = 'An iris unfurls around the portal as its pupil, woven of fine wavering fibers, amber within a ragged collarette and the swirl’s color beyond it, a window mirrored high on the left. Only as the iris fades or the next shockwave takes over do the lids blink shut over the portal and its glow.'
  readonly id = 'iris'
  readonly lifetime = 1.3
  /** for its outer edge */
  override readonly pace = 0.8
  override readonly reach = 0.95
  readonly title = 'Iris'

  glow(inputs: RingInputs) {
    const {age, angle, rho, rim, strength, swirl} = inputs
    const {arch, ending, height, limbus, lower, out, point, upper} = this.eyelids(inputs)
    const grown = out.div(this.reach).min(1)
    /** across the iris: 0 on the pupil’s edge, 1 at its outer edge */
    const across = rho.sub(1).div(out.max(0.02))
    const between = smoothstep(0, 0.04, upper.sub(point.y)).mul(smoothstep(0, 0.04, point.y.sub(lower)))
    // Their edges catch the light while they lie over the iris.
    const over = smoothstep(limbus.mul(1.05), limbus.mul(0.75), height).mul(smoothstep(0, 0.1, height))
    const lids = bell(point.y.sub(upper), 0.02).add(bell(point.y.sub(lower), 0.015).mul(0.6)).mul(over).mul(smoothstep(0, 0.12, arch))
    // Fibers run from the pupil to its edge, wavering, fine ones over coarse ones, thinning out here and there into dark crypts; whole turns of the angle close round the ring without a seam.
    const patches = mx_noise_float(vec3(circle(angle, 2.4), across.mul(1.5)))
    const bent = angle.add(patches.mul(0.06))
    const fine = float(1).sub(abs(mx_noise_float(vec3(circle(bent, 30), across.mul(0.9).add(3.1)))))
    const coarse = float(1).sub(abs(mx_noise_float(vec3(circle(bent, 9), across.mul(0.9).add(9.7)))))
    const crypts = smoothstep(-0.4, 0.05, patches).mul(0.7).add(0.3)
    // The collarette, a ragged seam round the pupil, brighter than the rest: within it the iris is amber, which flares out along its coarse fibers like a sunflower’s petals, beyond it the swirl’s color.
    const seam = sin(angle.mul(13).add(1.7)).mul(0.45).add(sin(angle.mul(29).add(0.4)).mul(0.3)).add(sin(angle.mul(7).add(4.1)).mul(0.25))
    const ragged = across.sub(seam.mul(0.04).add(coarse.sub(0.75).mul(0.3)).add(collarette))
    const pupillary = smoothstep(0.04, -0.04, ragged)
    const crest = bell(ragged, 0.04)
    const weave = fine.pow4().mul(0.75).add(coarse.pow4().mul(0.55)).mul(crypts).add(0.04)
    // Furrows ring its outer half, where it folds as the pupil widens, and it darkens toward its edge; round the pupil, it keeps out of the rim’s glare.
    const furrows = float(1).sub(sin(across.mul(22).add(seam.mul(1.2))).mul(0.5).add(0.5).pow4().mul(smoothstep(0.5, 0.7, across)).mul(0.5))
    const limb = smoothstep(1, 0.7, across).mul(0.8).add(0.2).mul(smoothstep(0, 0.3, across).mul(0.6).add(0.4))
    const within = smoothstep(1, 0.975, across).mul(smoothstep(-0.02, 0.03, across))
    const amber = mix(rim, vec3(1, 0.62, 0.22), 0.65)
    const stroma = mix(swirl, amber.mul(0.6), pupillary).mul(weave.mul(furrows).mul(limb)).add(mix(amber, vec3(1), 0.3).mul(crest.mul(fine.pow2()).mul(0.6)))
    // the pigment frill beading the pupil’s edge
    const ruff = bell(rho.sub(1.015), 0.012).mul(sin(angle.mul(72)).mul(0.3).add(0.7))
    // A window is mirrored on it, its four panes leaning, over the pupil’s edge high on the left, with a small glint across from it.
    const window = point.sub(vec2(Math.cos(mirroredAt), Math.sin(mirroredAt)).mul(out.mul(0.62).add(1)))
    const upright = vec2(window.x.mul(Math.cos(leaning)).add(window.y.mul(Math.sin(leaning))), window.y.mul(Math.cos(leaning)).sub(window.x.mul(Math.sin(leaning))))
    const size = grown.mul(0.9).add(0.1)
    const panes = smoothstep(size.mul(0.13), size.mul(0.1), abs(upright.x)).mul(smoothstep(size.mul(0.18), size.mul(0.15), abs(upright.y))).mul(float(1).sub(bell(upright.x, 0.012))).mul(float(1).sub(bell(upright.y, 0.012)))
    const glint = point.sub(vec2(Math.cos(mirroredAt + 3), Math.sin(mirroredAt + 3)).mul(out.mul(0.5).add(1))).length()
    const mirrored = panes.mul(2.4).add(bell(window.length(), 0.3).mul(0.3)).add(bell(glint, size.mul(0.04)).mul(1.2)).mul(grown)
    const eye = stroma.mul(within).mul(1.7).add(amber.mul(ruff)).add(vec3(1, 0.99, 0.96).mul(mirrored)).mul(between).add(mix(rim, vec3(1), 0.5).mul(lids))
    return eye.mul(smoothstep(0, appearing, age)).mul(this.left(inputs, 1)).mul(this.remains(ending)).mul(strength.div(2))
  }

  override mask(inputs: RingInputs) {
    const {age, life, until} = inputs
    const {lower, open, point, upper} = this.eyelids(inputs)
    // Keep the fine luminous edges of the lids themselves, but no stripe beyond the corners of the eye.
    const gap = upper.sub(point.y).min(point.y.sub(lower))
    const between = smoothstep(-0.04, 0, gap).mul(smoothstep(0, 0.04, upper))
    // Even the outer lens stays free of the lids’ outline until they fall. Let go just before the ring is gone.
    const contour = float(1).sub(smoothstep(0.4, 1, open))
    const weight = contour.mul(smoothstep(0, 0.018, life.min(until).sub(age)))
    return mix(float(1), between, weight)
  }

  /** The upper lid comes down further than the lower one comes up. A handover makes them blink shut early. */
  private eyelids(inputs: RingInputs) {
    const {age, angle, life, rho} = inputs
    const ending = this.ending(inputs)
    const out = this.travelled(inputs)
    const limbus = out.add(1)
    const point = circle(angle, rho)
    const shut = smoothstep(life.mul(falling[0]), life.mul(falling[1]), age).max(ending)
    const open = float(1).sub(shut)
    const arch = float(1).sub(point.x.div(limbus.add(0.35)).pow2()).max(0)
    const height = open.mul(limbus.mul(1.3).add(0.2))
    const upper = arch.mul(height)
    return {
      arch,
      ending,
      height,
      limbus,
      lower: upper.mul(-0.85),
      open,
      out,
      point,
      upper,
    }
  }
}
