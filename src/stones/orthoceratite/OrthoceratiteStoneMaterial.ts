import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_noise_float, positionGeometry, rotate, select, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from '../lib/cells.ts'
import {inclusion, stoneFootprint} from '../lib/stoneDetail.ts'

/** A section through a fossil bed: spar in the chambers, calcite in the walls and the siphuncle that ran from chamber to chamber. */
function orthocones(q: Node<'vec3'>, pixel: Node<'float'>) {
  const level = q.y.add(mx_noise_float(q.mul(1.4)).mul(0.026))
  const bed = cellRandom(vec3(level.div(0.18).floor(), 12, 4))
  const size = vec3(bed.y.mul(0.34).add(0.32), 0.18, bed.y.mul(0.1).add(0.15))
  // The current sorts the shells broadside into roughly parallel shoals, each bed with its own heading. Stagger each file along it.
  const plane = rotate(q.xz, bed.x.sub(0.5).pow3().mul(10).add(bed.z.mul(0.37)))
  const file = plane.y.div(size.z).add(bed.z)
  const shift = cellRandom(vec3(file.floor(), 1, level.div(0.18).floor())).x
  const lattice = vec3(plane.x.div(size.x).add(shift), level.div(size.y), file)
  const {offset, random} = inclusion(lattice, 0.14)
  const local = offset.mul(size)
  const along = select(random.z.lessThan(0.5), local.x, local.x.negate())
  const halfLength = random.x.mul(0.18).add(0.24).mul(size.x)
  const axial = along.div(halfLength).mul(0.5).add(0.5).clamp()
  const radius = axial.mul(0.83).add(0.17).mul(random.y.mul(0.027).add(bed.y.mul(0.013)).add(0.024))
  const radial = local.yz.add(vec2(along.mul(random.z.sub(0.5)).mul(0.064), along.mul(random.x.sub(0.5)).mul(0.12))).length()
  // No solid caps at the broken ends: sediment enters the mouth and patches of the shell have dissolved back into the matrix.
  const erosion = mx_noise_float(q.mul(35)).mul(0.5).add(0.5)
  const side = radial.sub(radius).add(erosion.mul(0.0015))
  const end = halfLength.sub(along.abs()).sub(erosion.mul(0.021))
  const section = insideBy(side, pixel).mul(end.smoothstep(0, pixel.max(0.009))).mul(visibleDetail(pixel, 0.065))
  const wall = insideBy(side.negate().sub(0.0028), pixel)
  // Septa bow toward the narrow end and grow farther apart as the animal grows. There are none in its final living chamber.
  const phase = axial.mul(1.6).add(1).log().mul(12.5).sub(radial.div(radius).clamp().pow2().mul(0.41))
  const septum = phase.add(0.5).fract().sub(0.5).abs().smoothstep(0.035, 0.12).oneMinus().mul(visibleDetail(pixel, 0.017))
  const tube = insideBy(radial.sub(0.0028), pixel).mul(visibleDetail(pixel, 0.006))
  const chambered = axial.smoothstep(0.78, 0.82).oneMinus()
  const shell = max(wall, max(septum, tube).mul(chambered)).mul(erosion.smoothstep(0.58, 0.94).mul(-0.65).add(1))
  // Mud seeped into some chambers; the ones sealed off from it filled with lighter spar instead.
  const spar = cellRandom(vec3(phase.floor(), random.x.mul(812).floor(), bed.z.mul(73).floor())).y
  const fill = mix(float(0.5), spar, visibleDetail(pixel, 0.026)).mul(chambered).mul(erosion.mul(0.34).add(0.66))
  return {
    section,
    shell,
    fill,
  }
}

/** Red orthoceratite limestone. Some cuts expose the tapered nautiloids and their bowed partitions, others just a calcite ring. */
export default class OrthoceratiteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.27})
    this.name = 'Öland orthoceratite limestone'
    const p = positionGeometry
    const pixel = stoneFootprint()
    const q = rotate(p, vec3(-0.2, 0.14, 0.31))
    const fossil = orthocones(q, pixel)
    const nodules = mx_noise_float(q.mul(vec3(3.2, 6, 2.7))).add(mx_noise_float(p.mul(22)).mul(0.16)).smoothstep(-0.48, 0.58)
    const marl = mx_noise_float(q.mul(vec3(4, 16, 3)).add(7)).add(mx_noise_float(q.mul(55)).mul(0.16).mul(visibleDetail(pixel, 0.018)))
    const parting = marl.abs().smoothstep(0.012, 0.065).oneMinus().mul(nodules.smoothstep(0.45, 0.92)).mul(visibleDetail(pixel, 0.015))
    // Crushed shell hash in the sediment between larger fossils: splinters picked out in cream where the block cuts them.
    const hash = mx_noise_float(q.mul(vec3(60, 170, 86))).smoothstep(0.51, 0.71).mul(visibleDetail(pixel, 0.008)).mul(nodules)
    const matrix = mix(color(hsl.integer(26, 34, 30)), color(hsl.integer(37, 46, 50)), nodules).mul(parting.mul(-0.25).add(1))
    const sediment = mix(matrix, color(hsl.integer(70, 24, 76)), hash.mul(0.65))
    const infill = mix(sediment, color(hsl.integer(65, 33, 72)), fossil.fill.mul(0.83))
    const grain = mx_noise_float(p.mul(156)).mul(visibleDetail(pixel, 0.0064))
    this.colorNode = mix(sediment, mix(infill, color(hsl.integer(80, 31, 84)), fossil.shell), fossil.section).mul(grain.mul(0.11).add(1))
    this.roughnessNode = float(0.27).sub(fossil.section.mul(0.06)).sub(fossil.section.mul(fossil.shell).mul(0.06))
    this.normalNode = heightNormal(grain.mul(0.00009).add(fossil.section.mul(fossil.shell).mul(0.00016)))
  }
}
