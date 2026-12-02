import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {cellRoll} from '../lib/cellRoll.ts'

/** A set of wide scoops from a knife, with compressed centers and paint heaped on the trailing edge. */
function deposits(position: Node<'vec2'>, pitch: number, tilt: number, seed: number, scoring: Node<'float'>) {
  const cos = Math.cos(tilt)
  const sin = Math.sin(tilt)
  const grid = vec2(position.dot(vec2(cos, sin)), position.dot(vec2(-sin, cos))).mul(vec2(1 / pitch, 2.4 / pitch))
  const staggered = grid.add(vec2(grid.y.floor().mod(2).mul(0.5), 0))
  const cell = staggered.floor()
  const center = vec2(cellRoll(cell, seed), cellRoll(cell, seed + 1)).mul(0.18).add(0.41)
  const p = staggered.fract().sub(center)
  const u = p.x.div(cellRoll(cell, seed + 2).mul(0.095).add(0.31))
  const width = cellRoll(cell, seed + 3).mul(0.11).add(0.21)
  const bend = float(1).sub(u.pow2()).clamp().mul(cellRoll(cell, seed + 4).sub(0.5).mul(0.22))
  const v = p.y.div(width).sub(bend).sub(u.mul(cellRoll(cell, seed + 5).sub(0.5).mul(0.21)))
  // Every scoop goes smoothly to zero inside its cell, so no gridded seams contribute to the normals.
  const body = float(1).sub(u.pow4()).sub(v.pow2()).smoothstep(0, 0.63)
  const lip = v.sub(0.57).mul(3.9).pow2().negate().exp().mul(0.36)
  const cuts = v.mul(22).add(u.mul(3.1)).add(u.pow2().mul(3.8)).cos().mul(scoring).mul(0.067)
  return body.mul(u.mul(-0.19).add(0.6).add(lip).add(cuts)).mul(cellRoll(cell, seed + 6).mul(0.4).add(0.57))
}

/** Heavy oil in two overlapping passes, with a planed scoop, shallow blade chatter and a piled edge on each deposit. */
export default class KnifeOilCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Broad, overlapping palette-knife scoops over a thinner layer of oil, with scored troughs and glossy lifted ridges.'
  override readonly strength = 0.64
  override readonly title = 'Knife-laid oil'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'blade chatter fades first, then the wider knife scoops',
      },
      {
        base: 'light',
        description: 'glossy ridges rise out of flatter, compressed oil paint',
      },
      {
        base: 'texture',
        description: 'RGB stays in register with the picture; knife loads stand taller over light pigment',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    const warped = position.add(vec2(mx_noise_float(position.mul(10)), mx_noise_float(position.mul(13).add(8))).mul(0.024))
    const load = deposits(warped, 0.106, 0.49, 40, fine(0.003)).max(deposits(warped.add(vec2(0.03, -0.02)), 0.076, -0.66, 50, fine(0.0025)).mul(0.77)).mul(fine(0.024)).toVar('knifeLoad')
    const pigment = luminance.sqrt().mul(0.29).add(0.67)
    const furrows = mx_noise_float(warped.mul(vec2(35, 101))).mul(fine(0.011))
    material.colorNode = image.mul(load.mul(0.29).add(furrows.mul(0.095)).add(0.88)).add(vec3(0.044, 0.021, 0.008).mul(load))
    material.normalNode = heightNormal(load.mul(pigment).mul(0.0058).add(furrows.mul(0.00055)))
    material.roughnessNode = mix(float(0.64), float(0.28), load.clamp())
    material.clearcoatNode = load.clamp().mul(0.5).add(0.08)
    material.clearcoatRoughness = 0.26
  }
}
