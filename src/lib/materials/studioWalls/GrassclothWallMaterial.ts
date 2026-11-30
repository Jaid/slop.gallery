import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {unit, wallCoordinates} from './coordinates.ts'

/** the width of a hand-woven sheet, in meters */
export const grassclothSheet = 0.9

/**
 * Woven grasscloth in warm straw and honey. Fine irregular horizontal wefts pass over a quieter vertical warp,
 * with visible sheet joins and slight color differences between strips. Its matte fibers and paper backing
 * read at close range but blend to their average from across a room.
 */
export default class GrassclothWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.92,
      envMapIntensity: 0.2,
    })
    const {u, v, footprint} = wallCoordinates()
    const sheet = u.div(grassclothSheet)
    const sheetIndex = sheet.floor()
    const sheetTone = mx_cell_noise_float(vec2(sheetIndex, 3)).sub(0.5).mul(0.12)
    const edge = sheet.fract().min(sheet.fract().oneMinus()).mul(grassclothSheet)
    const join = insideBy(edge.sub(0.0013), footprint).mul(visibleDetail(footprint, 0.012))
    const fiberDetail = visibleDetail(footprint, 0.006)
    const warpDetail = visibleDetail(footprint, 0.003)
    // The uneven width and tone of the wefts come from a slow field along the fibers and a faster one across them.
    const drift = mx_noise_float(vec3(u.mul(2), v.mul(12), 2)).mul(0.8).add(mx_cell_noise_float(vec2(sheetIndex, 11)).mul(5))
    const phase = v.mul(2 * Math.PI / 0.0055).add(drift)
    const weft = mix(float(0.5), phase.sin().mul(0.5).add(0.5), fiberDetail)
    const warp = mix(float(0.5), u.mul(2 * Math.PI / 0.0027).sin().mul(0.5).add(0.5), warpDetail)
    const fiberTone = unit(mx_noise_float(vec3(u.mul(3), v.mul(70), 7)))
    // Coarser slubs and bundles of fibers stay legible beyond the individual threads.
    const bundles = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(7), v.mul(60), 13))), visibleDetail(footprint, 0.025))
    const cloud = unit(mx_noise_float(vec3(u.mul(1.6), v.mul(1.6), 11)))
    const paper = mix(color(hsl.integer(72, 30, 40)), color(hsl.integer(85, 33, 60)), cloud.mul(0.45).add(fiberTone.mul(0.35)).add(0.1))
    this.colorNode = paper.mul(weft.sub(0.5).mul(0.45).add(bundles.sub(0.5).mul(0.65)).add(warp.sub(0.5).mul(0.16)).add(sheetTone).add(1)).mul(join.mul(-0.3).add(1))
    this.roughnessNode = float(0.9).add(weft.sub(0.5).mul(0.07)).min(1)
    this.normalNode = heightNormal(weft.sub(0.5).mul(0.00032).add(bundles.sub(0.5).mul(0.00025)).add(warp.sub(0.5).mul(0.00008)).sub(join.mul(0.00025)))
  }
}
