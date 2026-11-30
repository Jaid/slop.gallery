import {color, float, Fn, If, min, mix, mx_noise_float, mx_worley_noise_vec2, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {bond, cellSeed, cellTone, wallField} from './field.ts'

/** Salt-green finger tiles with uneven edges, rounded shoulders and a darker pool of glaze at each rim. */
export default class CeladonWallMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      clearcoat: 0.48,
      clearcoatRoughness: 0.23,
      envMapIntensity: 0.55,
    })
    const {pixel, point} = wallField()
    const width = 0.114
    const height = 0.386
    // Warp the whole bed continuously so opposite sides of each grout joint agree.
    const wobble = mx_noise_float(point.mul(vec2(28, 8))).mul(0.002).mul(visibleDetail(pixel, 0.04))
    const {cell, local} = bond(point.add(vec2(wobble, wobble.mul(-0.7))), width, height, 'columns')
    const seed = cellSeed(cell, 17)
    const drift = cellTone(seed).mul(0.27).mul(visibleDetail(pixel, width))
    const inset = min(float(width / 2).sub(local.x.abs()), float(height / 2).sub(local.y.abs())).sub(0.003)
    const edge = inset.sub(0.002).smoothstep(0, 0.011).toVar('celadonShoulder')
    const ceramic = mix(float(0.93), insideBy(inset.negate(), pixel), visibleDetail(pixel, width)).toVar('celadonCeramic')
    const flow = mx_noise_float(point.mul(vec2(34, 12)).add(13)).mul(visibleDetail(pixel, 0.055)).toVar('celadonFlow')
    const grain = mx_noise_float(point.mul(301).add(23)).mul(visibleDetail(pixel, 0.005)).toVar('celadonGrain')
    const crackle = Fn(() => {
      const mark = float(0).toVar()
      const resolved = visibleDetail(pixel, 0.0035)
      // The fired glaze’s hairline crazing shows only close to the surface.
      If(resolved.greaterThan(0), () => {
        const cells = mx_worley_noise_vec2(point.mul(106).add(flow.mul(0.32)), 0.89).toVar()
        const fissure = cells.y.sub(cells.x).div(106)
        mark.assign(insideBy(fissure.sub(0.00006), pixel).mul(resolved).mul(flow.smoothstep(-0.18, 0.1)))
      })
      return mark
    })()
    // The glaze thins over the crowns. A little iron specks the glaze; the lime grout stays sandy and matte.
    const pool = edge.mul(0.31).add(drift).add(flow.mul(0.18)).add(0.25).clamp(0, 1)
    const iron = grain.smoothstep(0.21, 0.45)
    const glaze = mix(color(0x24_64_5B), color(0xA6_C5_97), pool).mul(iron.mul(-0.34).sub(crackle.mul(0.11)).add(1))
    const grout = color(0x77_7B_6D).mul(grain.mul(0.51).add(1))
    this.colorNode = mix(grout, glaze, ceramic)
    this.roughnessNode = mix(float(0.88), flow.mul(0.12).add(cellTone(seed, 209).mul(0.08)).add(0.32), ceramic)
    this.clearcoatNode = ceramic.mul(0.48)
    const relief = edge.mul(0.0038).add(flow.mul(0.00045)).mul(ceramic)
    const normal = heightNormal(relief.add(grain.mul(mix(float(0.00021), float(0.000035), ceramic))).mul(visibleDetail(pixel, width)))
    this.normalNode = normal
    this.clearcoatNormalNode = normal
  }
}
