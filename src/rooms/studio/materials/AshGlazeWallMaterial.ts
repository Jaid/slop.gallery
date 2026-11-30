import {color, float, Fn, If, mix, mx_cell_noise_vec3, mx_noise_float, mx_worley_noise_vec2, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {mineralFlecks, runningBond, unit, wallPlane} from './wallFields.ts'

/** Oatmeal ceramic in staggered vertical courses. Ash in the kiln melts into the warm pooling glaze; the iron in the clay freckles through it. */
export default class AshGlazeWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'ash-glaze',
      roughness: 0.32,
    })
    const {point, pixel, seed} = wallPlane()
    const width = 0.105
    const height = 0.237
    const grout = 0.004
    const round = 0.008
    // The tiles stand on end, with the neighboring columns stepped half a tile up.
    const {cell, local} = runningBond(point.yx, height, width)
    const random = mx_cell_noise_vec3(cell.add(seed)).toVar()
    const xy = local.yx
    const field = point.add(seed.mul(0.31)).toVar()
    const slip = mx_noise_float(field.mul(vec2(43, 37))).toVar()
    const box = xy.abs().sub(vec2(width, height).mul(0.5).sub(grout / 2 + round))
    const edge = box.max(0).length().add(box.x.max(box.y).min(0)).sub(round).add(slip.mul(0.0012)).toVar()
    const tileArea = ((width - grout) * (height - grout) - (4 - Math.PI) * round ** 2) / (width * height)
    const tile = mix(tileArea, insideBy(edge, pixel), visibleDetail(pixel, 0.047)).toVar()
    const bevel = edge.negate().smoothstep(0, 0.007).toVar()
    const bowl = xy.div(vec2(width / 2, height / 2)).toVar()
    // Where the glaze runs, it gathers into short amber drips at the toe.
    const fluid = unit(mx_noise_float(field.mul(vec2(38, 14)))).toVar()
    const runnels = unit(mx_noise_float(field.mul(vec2(58, 4)))).toVar()
    const runoff = runnels.mul(0.043).add(random.y.mul(0.019))
    const tileDetail = visibleDetail(pixel, width)
    const pooling = xy.y.add(height / 2).sub(runoff).smoothstep(-0.025, 0.005).oneMinus().mul(random.y.smoothstep(0.26, 0.88)).mul(runnels.smoothstep(0.25, 0.75)).mul(tileDetail)
    const melt = mix(color(0xB3_A3_8A), color(0xE9_DF_CB), mix(0.5, random.x, tileDetail).mul(0.82).add(fluid.mul(0.18)))
    const glaze = mix(melt, color(0xA6_77_4A), pooling).mul(bevel.mul(0.075).add(0.925))
    const iron = mineralFlecks(field, pixel, 150)
    const cracksDetail = visibleDetail(pixel, 0.0015)
    // Only close views resolve the veil of hairline crazing. No derivatives inside the branch.
    const cracks = Fn(() => {
      const coverage = float(0).toVar()
      If(cracksDetail.greaterThan(0), () => {
        const grains = mx_worley_noise_vec2(field.mul(37).add(slip.mul(0.15)))
        const d = grains.y.sub(grains.x).mul(1 / 74)
        coverage.assign(insideBy(d.sub(0.00028), pixel).mul(cracksDetail))
      })
      return coverage
    })().toVar()
    const clay = mix(glaze, color(0x71_50_37), iron.cover.mul(0.5)).mul(cracks.mul(-0.18).add(1))
    const mortar = color(0x9B_8A_73).mul(slip.mul(0.15).add(1))
    this.colorNode = mix(mortar, clay, tile)
    this.roughnessNode = mix(0.88, fluid.mul(0.18).add(0.27).sub(pooling.mul(0.06)).add(cracks.mul(0.12)), tile)
    const crown = bowl.dot(bowl).mul(-0.0009).add(random.z.mul(0.0015)).add(0.0047)
    this.normalNode = heightNormal(bevel.mul(crown.add(slip.mul(0.0005))).mul(visibleDetail(pixel, 0.032)).sub(iron.relief.mul(tile).mul(0.00008)))
  }
}
