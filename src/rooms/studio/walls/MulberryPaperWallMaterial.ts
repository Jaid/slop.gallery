import type {Node} from 'three/webgpu'

import {color, float, Fn, hash, If, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {band, bond, cellSeed, cellTone, wallField} from './field.ts'

/** The relief and signed tint of curved kozo fibers. Their bounds allow the four closest cells to overlap. */
const kozo = (point: Node<'vec2'>, pixel: Node<'float'>) => Fn(() => {
  const height = float(0).toVar('kozoHeight')
  const tint = float(0).toVar('kozoTint')
  const detail = visibleDetail(pixel, 0.004)
  // The sums and all pixel derivatives stay outside the per-fiber search. Skip the search altogether once the fibers are smaller than a pixel.
  If(detail.greaterThan(0), () => {
    const size = 0.017
    const grid = point.div(size).toVar('kozoGrid')
    const corner = grid.sub(0.5).floor()
    for (const [x, y] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const cell = corner.add(vec2(x, y)).toVar()
      const key = cellSeed(cell, 473).toVar()
      const center = cell.add(0.5).add(vec2(cellTone(key, 29), cellTone(key, 151)).mul(0.68))
      const offset = grid.sub(center).mul(size).toVar()
      const turn = hash(key).mul(Math.PI * 2).toVar()
      const axis = vec2(turn.cos(), turn.sin()).toVar()
      const length = hash(key.add(97)).mul(0.0058).add(0.002).toVar()
      const along = offset.dot(axis).div(length).toVar()
      const bounded = along.clamp(-1, 1).toVar()
      const bend = bounded.mul(bounded).mul(cellTone(key, 521).mul(0.0055)).add(bounded.mul(0.0007))
      const across = offset.dot(vec2(axis.y.negate(), axis.x)).sub(bend)
      const ends = along.sub(bounded).mul(length)
      const radius = hash(key.add(311)).mul(0.00017).add(0.0001).mul(bounded.abs().mul(-0.64).add(1))
      const distance = vec2(ends, across).length().sub(radius)
      const fiber = insideBy(distance, pixel).mul(hash(key.add(613)).smoothstep(0.08, 0.48)).mul(detail)
      height.assign(height.max(fiber))
      tint.addAssign(fiber.mul(cellTone(key, 701).mul(1.02).add(0.31)))
    }
  })
  return vec2(height, tint)
})()

/** Hand-dyed mulberry paper, with softly lapped sheets, pigment blooms and long kozo fibers suspended in the pulp. */
export default class MulberryPaperWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({envMapIntensity: 0.2})
    const {pixel, point} = wallField()
    const bloom = mx_noise_float(point.mul(2.1).add(53)).toVar('paperBloom')
    const mottling = mx_noise_float(point.mul(vec2(31, 58)).add(12)).mul(visibleDetail(pixel, 0.029)).toVar('paperMottling')
    const warp = mottling.mul(0.006).add(bloom.mul(0.003))
    const width = 0.92
    const height = 1.22
    const {cell, local} = bond(point.add(vec2(warp, warp.mul(-0.65))), width, height, 'rows')
    const sheet = cellTone(cellSeed(cell, 221))
    // Two deckled edges overlap by a few millimeters. Most of the contrast is in the paper dye, not the seam.
    const lap = band(float(width / 2).sub(local.x.abs()), 0.0026, pixel).max(band(float(height / 2).sub(local.y.abs()), 0.0032, pixel))
    const pulp = mx_noise_float(point.mul(vec2(217, 152)).add(98)).mul(visibleDetail(pixel, 0.008)).toVar('paperPulp')
    const dye = bloom.mul(0.18).add(mottling.mul(0.28)).add(sheet.mul(0.08)).add(0.54).clamp(0, 1)
    const paper = mix(color(0x76_63_77), color(0xB2_A3_AC), dye)
    const fiber = kozo(point, pixel).toVar('paperFibers')
    this.colorNode = paper.mul(pulp.mul(0.26).add(lap.mul(0.08)).add(fiber.y).add(1).max(0))
    this.roughnessNode = float(0.94).add(pulp.mul(0.05)).sub(lap.mul(0.04)).min(1)
    this.normalNode = heightNormal(pulp.mul(0.00013).add(fiber.x.mul(0.000043)).add(lap.mul(0.00018)).add(mottling.mul(0.00029)))
  }
}
