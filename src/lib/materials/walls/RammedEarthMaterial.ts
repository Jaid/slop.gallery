import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, positionWorld, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {wallPlane} from './wallPlane.ts'

/** Ochre, red clay and cream caliche, tamped in lifts. Pockets of pale sand pinch out along the bedding; little exposed stones break through the packed face. */
export default class RammedEarthMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.92})
    const {p, footprint} = wallPlane()
    // The elevation bends in 3D so courses turn a corner without starting a different section of earth.
    const warp = mx_noise_float(positionWorld.mul(0.72)).mul(0.095).add(mx_noise_float(positionWorld.mul(3.8)).mul(0.016))
    const crumbs = mx_noise_float(positionWorld.mul(30))
    const lift = p.y.add(warp).add(crumbs.mul(0.004)).div(0.225)
    const row = lift.floor()
    const bed = lift.fract()
    const clay = (index: typeof row) => mx_cell_noise_float(vec2(index, 11))
    const deposit = mix(clay(row.sub(1)), clay(row), bed.smoothstep(0, 0.078))
    const coarse = mx_noise_float(positionWorld.mul(vec3(1.7, 16, 1.7)))
    const lens = mx_noise_float(positionWorld.mul(vec3(0.9, 2.7, 0.9))).mul(0.29).add(0.11).sub(bed.sub(0.74).abs()).smoothstep(0, 0.09)
    const sand = deposit.mul(0.76).add(coarse.mul(0.13)).add(0.1).clamp()
    const earth = mix(color(hsl.integer(41, 59, 48)), color(hsl.integer(71, 49, 73)), sand)
    const grit = mx_noise_float(positionWorld.mul(215)).mul(visibleDetail(footprint, 0.007))
    // One embedded chip at most per cell, staying inside it even at the largest radius. Coarser pockets form in sandy lifts.
    const chips = p.mul(vec2(34, 47))
    const seed = mx_cell_noise_float(chips.floor())
    const center = vec2(seed.mul(73).fract(), seed.mul(39).fract()).mul(0.32).add(0.34)
    const chip = chips.fract().sub(center).length().sub(seed.mul(0.19).add(0.053)).add(crumbs.mul(0.04))
    const packed = seed.add(lens.mul(0.4)).smoothstep(0.74, 0.86)
    const pebble = insideBy(chip, footprint.mul(47)).mul(packed).mul(visibleDetail(footprint, 0.016))
    const stone = mix(color(hsl.integer(61, 22, 33)), color(hsl.integer(80, 27, 79)), seed.mul(11).fract())
    const sandbank = mix(earth, color(hsl.integer(79, 35, 79)), lens.mul(0.68))
    const seam = bed.min(bed.oneMinus()).smoothstep(0, 0.065).oneMinus()
    this.colorNode = mix(sandbank, stone, pebble.mul(0.77)).mul(grit.mul(0.14).sub(seam.mul(0.13)).add(1))
    this.roughnessNode = float(0.94).sub(pebble.mul(0.23)).add(grit.mul(0.03))
    this.normalNode = heightNormal(coarse.mul(0.0018).sub(seam.mul(0.0015)).add(grit.mul(0.00048)).add(pebble.mul(0.0013)))
  }
}
