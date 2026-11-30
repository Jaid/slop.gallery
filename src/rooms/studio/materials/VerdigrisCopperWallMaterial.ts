import {color, mix, mx_cell_noise_vec3, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {bandBy, runningBond, unit, wallPlane} from './wallFields.ts'

/** Lapped copper sheets with small peened rivets. Wet streaks run down into matte green patina, leaving worn copper at some of the folds. */
export default class VerdigrisCopperWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'verdigris-copper',
      roughness: 0.68,
      envMapIntensity: 0.85,
    })
    const {point, pixel, seed} = wallPlane()
    const width = 0.94
    const height = 0.64
    const {cell, local} = runningBond(point, width, height)
    const random = mx_cell_noise_vec3(cell.add(seed)).toVar()
    const fromEdge = vec2(width / 2, height / 2).sub(local.abs()).toVar()
    const seam = fromEdge.x.min(fromEdge.y).toVar()
    const fromTop = local.y.negate().add(height / 2).toVar()
    const fromBottom = local.y.add(height / 2).toVar()
    const lap = fromBottom.smoothstep(0, 0.0025).mul(fromBottom.smoothstep(0.0045, 0.013).oneMinus()).mul(visibleDetail(pixel, 0.028)).toVar()
    const crease = bandBy(seam, 0.0018, pixel).toVar()
    const rivetRadius = 0.006
    const rivetDistance = fromEdge.sub(vec2(0.031, 0.024)).length().toVar()
    const rivetDetail = visibleDetail(pixel, 0.014)
    const head = insideBy(rivetDistance.sub(rivetRadius), pixel).mul(rivetDetail).toVar()
    const rivetHeight = rivetDistance.div(rivetRadius).pow2().oneMinus().max(0).pow2().mul(rivetDetail)
    const field = point.add(seed.mul(0.38)).toVar()
    const sheet = local.add(random.xy.mul(4.17)).toVar()
    const streaks = unit(mx_noise_float(sheet.mul(vec2(24, 1.9)))).toVar()
    const tide = unit(mx_noise_float(sheet.mul(vec2(5.2, 6.6)))).toVar()
    const crust = mx_noise_float(field.mul(81)).mul(visibleDetail(pixel, 0.026)).toVar()
    const grain = mx_noise_float(field.mul(330)).mul(visibleDetail(pixel, 0.004)).toVar()
    // Copper salts collect under the upper rivets. The longer stains start below each overlap and stop on that sheet.
    const track = fromEdge.x.sub(0.031).add(streaks.sub(0.5).mul(0.012)).abs().smoothstep(0.003, 0.016).oneMinus()
    const runoff = track.mul(fromTop.smoothstep(0.023, 0.039)).mul(fromTop.smoothstep(0.065, 0.23).oneMinus()).mul(random.z.mul(0.7).add(0.3))
    const water = streaks.smoothstep(0.37, 0.73).mul(fromTop.smoothstep(0.006, 0.025)).mul(fromTop.smoothstep(0.14, 0.5).oneMinus())
    const salts = tide.mul(0.43).add(water.mul(0.13)).add(random.x.mul(0.33)).add(runoff.mul(0.38)).add(crust.mul(0.11)).toVar()
    const verdigris = mix(color(0x37_60_58), color(0x5C_88_7B), salts.mul(1.21).clamp(0, 1)).mul(grain.mul(0.12).add(1))
    // The flat faces are mostly oxidized. Metal comes through where the folds and rivet heads have worn, and in a few patches where runoff was weakest.
    const thin = salts.smoothstep(0.11, 0.34).oneMinus()
    const rub = lap.mul(streaks.smoothstep(0.3, 0.72)).mul(random.y.mul(0.58).add(0.23))
    const copper = thin.pow2().mul(0.42).max(rub).max(head.mul(0.82)).toVar()
    const exposed = mix(color(0x75_52_3D), color(0xB1_7F_59), lap.mul(0.52).add(head.mul(0.34)).add(random.y.mul(0.14)))
    this.colorNode = mix(verdigris, exposed, copper).mul(crease.mul(-0.43).add(1))
    this.metalnessNode = copper.mul(0.84).add(0.05)
    this.roughnessNode = copper.mul(-0.31).add(crust.mul(0.05)).add(0.75)
    const spring = local.x.div(width / 2).pow2().mul(-0.0014).add(tide.mul(0.00085).mul(seam.smoothstep(0, 0.02)))
    const relief = spring.add(lap.mul(0.0035)).sub(crease.mul(0.0015)).add(rivetHeight.mul(0.0025))
    this.normalNode = heightNormal(relief.add(crust.mul(copper.oneMinus()).mul(0.00058)).add(grain.mul(0.00017)))
  }
}
