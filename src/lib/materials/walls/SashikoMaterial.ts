import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {wallPlane} from './wallPlane.ts'

/** A shippō (seven treasures) running stitch on indigo cloth. Two staggered families of circles make the petals; saffron thread picks out an occasional diagonal of rings. */
export default class SashikoMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.94})
    const {p, pixel: footprint} = wallPlane()
    const dye = mx_noise_float(p.mul(vec2(4, 0.85))).add(mx_noise_float(p.mul(14)).mul(0.26))
    // The warp and weft alternately pass over and under. A slub in one thread doesn’t stretch the whole cloth in its direction.
    const yarn = p.mul(vec2(Math.PI / 0.0022, Math.PI / 0.0024)).sin()
    const over = yarn.x.mul(yarn.y).mul(0.38)
    const weave = yarn.x.pow2().mul(over.add(0.62)).max(yarn.y.pow2().mul(float(0.62).sub(over))).sub(0.55).mul(visibleDetail(footprint, 0.0023))
    const slub = mx_noise_float(p.mul(vec2(190, 6))).add(mx_noise_float(p.mul(vec2(8, 170)))).mul(visibleDetail(footprint, 0.008))
    const cotton = mix(color(hsl.integer(259, 61, 24)), color(hsl.integer(247, 54, 45)), dye.mul(0.33).add(0.5).clamp()).mul(weave.mul(0.36).add(slub.mul(0.065)).add(1))
    const radius = 0.105
    const halfWidth = 0.0014
    const stitches = 48
    const step = Math.PI * 2 * radius / stitches
    const needle = p.add(vec2(mx_noise_float(p.mul(52)), mx_noise_float(p.mul(52).add(9))).mul(0.00065))
    const ring = (shift: number) => {
      const grid = needle.div(2 * radius).add(shift)
      const cell = grid.round()
      const q = grid.sub(cell).mul(2 * radius)
      const across = q.length().sub(radius)
      // Folding into a quadrant keeps the stitch spacing periodic across both axes, without an angle jump at the negative X axis.
      const angle = atan(q.y.abs(), q.x.abs().max(1e-7))
      const along = angle.mul(radius / step).fract().sub(0.5).abs().mul(step)
      const end = along.sub(step * 0.23).max(0)
      const distance = vec2(end, across).length()
      const arch = along.smoothstep(0.001, step * 0.35).oneMinus()
      const thickness = arch.mul(0.48).add(0.52).mul(halfWidth)
      const close = insideBy(distance.sub(thickness), footprint)
      // Once a stitch is too short to resolve, keep its share of a continuous filtered line rather than alternating bright and missing pixels.
      const far = insideBy(across.abs().sub(halfWidth), footprint).min(float(2 * halfWidth).div(footprint.max(1e-6))).mul(0.62)
      // At a tangency both rings would otherwise sew through the same spot. Every other ring takes its last stitch under the cloth before it gets there.
      const tucks = cell.x.add(cell.y).mul(0.5).fract().mul(2)
      const tucked = q.x.abs().min(q.y.abs()).smoothstep(step * 0.88, step * 1.1).oneMinus().mul(tucks)
      const thread = mix(far, close, visibleDetail(footprint, step)).mul(tucked.oneMinus())
      const crown = distance.smoothstep(0, halfWidth).oneMinus().mul(arch)
      const puncture = vec2(along.sub(step * 0.3), across).length().smoothstep(0, 0.003).oneMinus()
      const height = crown.mul(0.00075).sub(puncture.mul(0.00035)).mul(tucked.oneMinus()).mul(visibleDetail(footprint, 0.005))
      return {
        thread,
        height,
        cell,
      }
    }
    const first = ring(0)
    const second = ring(0.5)
    const cream = color(hsl.integer(84, 28, 84))
    const gold = color(hsl.integer(73, 67, 68))
    const accent = first.cell.x.add(first.cell.y).mul(0.25).fract().equal(0)
    this.colorNode = mix(mix(cotton, accent.select(gold, cream), first.thread), cream, second.thread)
    const stitch = first.thread.max(second.thread)
    this.roughnessNode = float(0.92).sub(stitch.mul(0.2)).add(slub.mul(0.03))
    this.normalNode = heightNormal(first.height.add(second.height).add(weave.mul(0.00015)))
  }
}
