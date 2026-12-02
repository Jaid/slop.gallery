import {color, float, mix, mx_noise_float, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellSeed, cellTone, localWallPlane} from './localWallPlane.ts'

/** Bundles of flat golden rush weave over and under one another in a five-strand basket weave. */
export default class WovenRushWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({envMapIntensity: 0.3})
    const {pixel, point} = localWallPlane()
    const bundle = 0.115
    const reed = bundle / 5
    const curvature = mx_noise_float(point.mul(6).add(8)).mul(0.0045).mul(visibleDetail(pixel, 0.13))
    const warped = point.add(vec2(curvature, curvature.mul(0.64))).div(bundle).toVar('rushGrid')
    const cell = warped.floor()
    const horizontal = cell.x.add(cell.y).mod(2).equal(0)
    const across = select(horizontal, warped.y, warped.x).mul(5).toVar('rushAcross')
    const along = select(horizontal, warped.x, warped.y).toVar('rushAlong')
    const key = cellSeed(vec2(across.floor(), select(horizontal, float(17), float(61))), 23)
    const patch = cellTone(cellSeed(cell, 337))
    const drift = mx_noise_float(point.mul(vec2(2.7, 1.9)).add(58)).toVar('rushDrift')
    const strandVariation = visibleDetail(pixel, reed * 2)
    const shade = cellTone(key).mul(0.48).mul(strandVariation).add(patch.mul(0.09)).add(drift.mul(0.27)).toVar('rushShade')
    const skew = mx_noise_float(vec2(along.mul(6), across.floor().mul(0.19))).mul(0.065).mul(strandVariation)
    const crossSection = across.fract().sub(0.5).add(skew).abs().toVar('rushSection')
    const acrossPixel = pixel.div(reed)
    const width = cellTone(key, 271).mul(0.08).mul(strandVariation).add(0.445)
    const shoulders = crossSection.smoothstep(width.sub(0.042).sub(acrossPixel.mul(0.45)), width.add(0.022).add(acrossPixel.mul(0.45))).oneMinus()
    const tuck = along.fract().sub(0.5).abs().mul(2).smoothstep(width.add(0.18), 1).toVar('rushTuck')
    // Long stems are slightly raised in the middle, slipping under the crossing bundle at either end.
    const crown = crossSection.mul(2).pow(2).oneMinus().max(0).pow(0.65).mul(shoulders)
    const strands = mx_noise_float(vec2(along.mul(5.5), across.mul(10)).add(28)).mul(visibleDetail(pixel, 0.0035)).toVar('rushStrands')
    const field = shade.add(strands.mul(0.34)).sub(tuck.mul(0.18)).add(0.54).clamp(0, 1)
    const straw = mix(color(0x81_70_47), color(0xDB_C6_99), field)
    const weave = mix(color(0x75_64_44), straw.mul(horizontal.select(1.03, 0.95)), shoulders.mul(tuck.mul(-0.26).add(1)))
    this.colorNode = mix(color(0xAA_94_6A).mul(drift.mul(0.19).add(1)), weave, visibleDetail(pixel, 0.055))
    this.roughnessNode = mix(float(0.85), float(0.71).add(strands.mul(0.11)), shoulders)
    const relief = crown.mul(tuck.oneMinus()).mul(0.004)
    this.normalNode = heightNormal(relief.mul(visibleDetail(pixel, reed)).add(strands.mul(0.00021)))
  }
}
