import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, roughness, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import MaterialOutputsNode from '../../rendering/MaterialOutputsNode.ts'
import {heightNormal, visibleDetail} from '../filters.ts'
import {wallPlane} from './wallPlane.ts'

/** Repoussé copper squares. Four chased leaves and four smaller ones rise out of each sheet, with a rolled perimeter and a boss at each corner. The high spots wear back to copper first. */
export default class PressedCopperMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.45,
      metalness: 0.8,
    })
    const {p, pixel: footprint} = wallPlane()
    const pitch = 0.48
    const xy = p.div(pitch).fract().sub(0.5).abs().mul(pitch)
    const a = xy.x.max(xy.y)
    const b = xy.x.min(xy.y)
    // Fold the tile along each leaf’s midrib. The intersection of two arcs pinches both ends of the leaf to a point.
    const leaf = (along: typeof a, across: typeof b, length: number) => {
      const arc = vec2(along.sub(length * 0.58), across.add(length * 0.45)).length()
      const inset = float(length * Math.hypot(0.5, 0.45)).sub(arc).max(0)
      const lobe = inset.smoothstep(0, length * 0.19)
      const vein = across.smoothstep(0, 0.005).oneMinus().mul(lobe)
      return lobe.sub(vein.mul(0.36))
    }
    const leaves = leaf(a, b, 0.18).max(leaf(a.add(b).mul(Math.SQRT1_2), a.sub(b).mul(Math.SQRT1_2), 0.143).mul(0.8))
    const edge = float(pitch / 2).sub(a)
    const bead = edge.sub(0.018).abs().smoothstep(0, 0.007).oneMinus()
    const beadlet = edge.sub(0.032).abs().smoothstep(0, 0.003).oneMinus()
    const boss = xy.sub(0.18).length().smoothstep(0, 0.012).oneMinus().max(xy.length().smoothstep(0, 0.019).oneMinus())
    const stamp = leaves.mul(0.8).max(bead.mul(0.72)).max(beadlet.mul(0.4)).max(boss)
    const joint = edge.smoothstep(0.0008, 0.004).oneMinus()
    const bloom = mx_noise_float(p.mul(4.8)).add(mx_noise_float(p.mul(26)).mul(0.33))
    const tooth = mx_noise_float(p.mul(176)).mul(visibleDetail(footprint, 0.007))
    const oxide = bloom.mul(0.23).add(0.74).sub(stamp.smoothstep(0.05, 0.9).mul(0.61)).add(tooth.mul(0.045)).clamp()
    const copper = mix(color(hsl.integer(42, 55, 46)), color(hsl.integer(51, 63, 66)), stamp)
    const patina = mix(color(hsl.integer(166, 25, 33)), color(hsl.integer(154, 33, 49)), bloom.mul(0.5).add(0.42).clamp())
    this.colorNode = mix(copper, patina, oxide).mul(joint.mul(-0.5).add(1))
    this.metalnessNode = mix(float(0.79), float(0.12), oxide)
    this.roughnessNode = mix(float(0.47).sub(stamp.mul(0.09)), float(0.76), oxide).add(tooth.mul(0.025))
    // The worn sheet keeps its broad material highlights without sharp SSR bleed along the baseboard.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
    this.normalNode = heightNormal(stamp.mul(0.009).sub(joint.mul(0.001)).add(tooth.mul(0.00018)))
  }
}
