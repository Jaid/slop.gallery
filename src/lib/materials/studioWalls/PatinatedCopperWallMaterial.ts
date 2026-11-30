import hsl from 'okhsl'
import {color, float, min, mix, mx_cell_noise_float, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {unit, wallCoordinates} from './coordinates.ts'

/** width and height of a copper sheet and half-width of its seam, in meters */
export const copperSheet = {
  width: 0.8,
  height: 1.2,
  seam: 0.0025,
} as const

/**
 * Copper panels under a mostly continuous, matte blue-green verdigris. Narrow rubbed edges and occasional
 * flecks reveal warm metal at the folded seams. Fine mineral crust, hammering and streaks break up the patina
 * without turning it into a high-contrast camouflage; the exposed metal alone catches the room’s lights.
 */
export default class PatinatedCopperWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.85,
      metalness: 0.05,
      envMapIntensity: 0.65,
    })
    const {u, v, footprint} = wallCoordinates()
    const {width, height, seam} = copperSheet
    const grid = vec2(u, v).div(vec2(width, height))
    const cell = grid.floor()
    const local = grid.fract().sub(0.5)
    const edge = min(float(0.5).sub(local.x.abs()).mul(width), float(0.5).sub(local.y.abs()).mul(height))
    const detail = visibleDetail(footprint, 0.015)
    const joint = insideBy(edge.sub(seam), footprint).mul(detail)
    const sheetTone = mx_cell_noise_float(vec3(cell, 4))
    const broad = unit(mx_noise_float(vec3(u.mul(1.1), v.mul(1.1), 2)))
    const bloom = unit(mx_noise_float(vec3(u.mul(3.7), v.mul(3.7), 7)))
    const speckle = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(45), v.mul(45), 11))), visibleDetail(footprint, 0.007))
    // Crusty, broken borders and narrow streaks interrupt the broader oxidation blooms.
    const streaks = unit(mx_noise_float(vec3(u.mul(15), v.mul(0.6), 19)))
    const seamBand = edge.smoothstep(0.004, 0.07).oneMinus().mul(detail)
    const crust = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(105), v.mul(105), 23))), visibleDetail(footprint, 0.006))
    // The patina is nearly continuous; raised folds rub bright and the oxide thins irregularly near them.
    const fold = insideBy(edge.sub(0.012), footprint).sub(joint).max(0).mul(detail)
    const worn = seamBand.mul(streaks.smoothstep(0.57, 0.72)).mul(0.08)
    const exposed = fold.mul(0.8).add(worn).clamp(0, 1)
    const copper = mix(color(hsl.integer(44, 50, 25)), color(hsl.integer(57, 48, 43)), sheetTone.mul(0.35).add(broad.mul(0.35)).add(0.15))
    const oxide = mix(color(hsl.integer(150, 30, 25)), color(hsl.integer(157, 31, 37)), broad.mul(0.35).add(bloom.mul(0.35)).add(sheetTone.mul(0.1)).add(0.1))
    const brush = mix(float(0.5), unit(mx_noise_float(vec3(u.mul(140), v.mul(6), 29))), visibleDetail(footprint, 0.004))
    const weatheredCopper = copper.mul(brush.sub(0.5).mul(0.18).add(1))
    const weatheredOxide = oxide.mul(crust.sub(0.5).mul(0.35).add(speckle.sub(0.5).mul(0.2)).add(streaks.sub(0.5).mul(0.1)).add(1))
    this.colorNode = mix(weatheredOxide, weatheredCopper, exposed).mul(joint.mul(-0.45).add(1))
    this.metalnessNode = mix(float(0.05), float(0.8), exposed)
    this.roughnessNode = mix(float(0.88), float(0.48), exposed).add(joint.mul(0.1)).min(1)
    const hammer = unit(mx_noise_float(vec3(u.mul(24), v.mul(24), 15)))
    this.normalNode = heightNormal(hammer.sub(0.5).mul(0.00035).mul(detail).add(crust.sub(0.5).mul(0.00025)).add(fold.mul(0.0008)).sub(joint.mul(0.0007)))
  }
}
