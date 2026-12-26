import type {F, V3} from '../lib/patterns.ts'
import type {Tints} from './PhasedRing.ts'
import type {RingInputs, RingMatter} from './PortalRing.ts'

import {float, mix, smoothstep, vec3} from 'three/tsl'

import {bell, circle} from '../lib/ringNodes.ts'
import PhasedRing from './PhasedRing.ts'

/** how far through its life its lids begin to fall shut, and by when they have */
const falling = [0.82, 0.97] as const
/** how bright the white of the eye is, which shows in the corners once its lids fall over the iris */
const white = 0.5
export type Gaze = Omit<RingInputs, keyof Tints> & Tints & {
  /** across the iris: 0 on the pupil’s edge, 1 at its outer edge */
  across: F
  /** how far through its life */
  t: F
}

/** An eye round the portal, the portal its pupil, whose lids blink shut over it at the end. Until shortly before, it looks like something else, so that comes as a surprise, see `settling` of `lib/iris.ts`. */
export default abstract class Eye extends PhasedRing {
  override readonly lifetime = 1.3
  override readonly pace = 0.8
  override readonly reach = 1.15

  override glow(inputs: RingInputs) {
    const {age, life, rho, rim, strength, swirl} = inputs
    const {arch, ending, height, limbus, lower, open, out, point, upper} = this.eyelids(inputs)
    const {cover, light} = this.paint({
      ...inputs,
      across: rho.sub(1).div(out.max(0.02)),
      rim: rim.rgb,
      swirl: swirl.rgb,
      t: age.div(life.max(1e-3)).clamp(0, 1),
    })
    // Wide open they cut nothing off, so what reaches beyond the iris doesn’t give them away.
    const between = mix(float(1), smoothstep(0, 0.035, upper.sub(point.y)).mul(smoothstep(0, 0.035, point.y.sub(lower))), smoothstep(1, 0.88, open))
    // The lids’ edges, wet and lit from above, with the shadow the upper one throws on the eye.
    const over = smoothstep(limbus.mul(1.05), limbus.mul(0.75), height).mul(smoothstep(0, 0.1, height)).mul(smoothstep(0, 0.12, arch))
    const edges = bell(point.y.sub(upper), 0.016).add(bell(point.y.sub(lower), 0.012).mul(0.7)).mul(over)
    const shade = smoothstep(0.5, 0, upper.sub(point.y)).mul(0.6)
    const shown = smoothstep(0, 0.05, age).mul(this.left(inputs, this.lifetime)).mul(this.remains(ending))
    const wet: V3 = mix(rim.rgb, vec3(1), 0.4).mul(edges.mul(0.8)).add(swirl.rgb.mul(edges.mul(0.4)))
    const corners = smoothstep(limbus.sub(0.02), limbus.add(0.03), rho).mul(over)
    const seen: V3 = mix(rim.rgb, vec3(1), 0.55).mul(corners.mul(smoothstep(0, 0.4, arch)).mul(white)).add(light)
    return this.within({
      cover: cover.max(corners.mul(0.9)).mul(between).mul(shown).mul(strength.min(1)),
      light: seen.mul(shade.oneMinus()).mul(between).add(wet).mul(shown).mul(strength.div(2)),
    }, inputs, limbus)
  }

  override mask(inputs: RingInputs) {
    const {age, life, until} = inputs
    const {lower, open, point, upper} = this.eyelids(inputs)
    const gap = upper.sub(point.y).min(point.y.sub(lower))
    const between = smoothstep(-0.04, 0, gap).mul(smoothstep(0, 0.04, upper))
    const contour = smoothstep(0.4, 1, open).oneMinus()
    return mix(float(1), between, contour.mul(smoothstep(0, 0.018, life.min(until).sub(age))))
  }

  /** What is painted between the lids. */
  protected abstract paint(gaze: Gaze): RingMatter

  private eyelids(inputs: RingInputs) {
    const {age, angle, life, rho} = inputs
    const ending = this.ending(inputs)
    const out = this.travelled(inputs)
    const limbus = out.add(1)
    const point = circle(angle, rho)
    const shut = smoothstep(life.mul(falling[0]), life.mul(falling[1]), age).max(ending)
    const open = shut.oneMinus()
    const arch = point.x.div(limbus.add(0.35)).pow2().oneMinus().max(0)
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
