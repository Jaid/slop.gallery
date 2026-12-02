import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, Fn, luminance, mix, mx_cell_noise_vec3, mx_noise_float, texture, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const tau = 2 * Math.PI

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** One trowel mark in a staggered layup. The swell of the blade broadens the heel and pushes up one lip. */
const knifeMark = Fn(([grid, cell, scores, salt]: [Vec2, Vec2, Float, Float]) => {
  const roll = mx_cell_noise_vec3(vec3(cell, salt)).toVar()
  const local = grid.sub(cell).sub(roll.xy.sub(0.5).mul(0.21)).toVar()
  const along = local.x.div(roll.y.mul(0.27).add(0.54)).toVar()
  const tip = along.mul(0.5).add(0.5).clamp().toVar()
  const bow = tip.sub(0.3).pow2().mul(0.29)
  const blade = local.y.sub(along.clamp(-1, 1).mul(roll.z.sub(0.5)).mul(0.39)).add(bow)
  const across = blade.div(tip.mul(-0.17).add(roll.x.mul(0.17)).add(0.38)).toVar()
  const pad = along.abs().smoothstep(0.52, 1).oneMinus().mul(across.abs().smoothstep(0.61, 1).oneMinus()).toVar()
  const lip = across.smoothstep(0.22, 0.82).mul(tip.mul(0.66).add(0.34))
  const rake = across.mul(3.2).add(along.mul(0.18)).mul(tau).cos()
  return pad.mul(lip.mul(0.65).add(rake.mul(scores).mul(0.044)).add(0.56)).mul(roll.z.mul(0.69).add(0.31))
}, {
  name: 'knifeMark',
  grid: 'vec2',
  cell: 'vec2',
  scores: 'float',
  salt: 'float',
  return: 'float',
})
/** Read the four bracketing cells. In cell units a mark reaches < 0.92 along x and < 0.993 along y, including its jitter, tilt and bow. */
function knifePass(point: Vec2, scores: Float, salt: number) {
  const grid = point.div(vec2(0.181, 0.073)).toVar()
  const cell = grid.floor().toVar()
  return knifeMark(grid, cell, scores, float(salt))
    .max(knifeMark(grid, cell.add(vec2(1, 0)), scores, float(salt)))
    .max(knifeMark(grid, cell.add(vec2(0, 1)), scores, float(salt)))
    .max(knifeMark(grid, cell.add(1), scores, float(salt)))
}

/** Thick wet paint laid in two crossing passes of a palette knife, with scooped flats and raised lips. */
export default class KnifeRidgesCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Heavy-body oil paint troweled in overlapping arcs, with ridged lips, scored flats and a linseed-oil sheen.'
  override readonly strength = 0.53
  override readonly title = 'Knife ridges'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'knife scoring softens first, then the stroke shoulders; luminance for the paint load is mip-filtered',
      },
      {
        base: 'light',
        description: 'raised and scooped paint relief, glossier where the knife carried the most oil',
      },
      {
        base: 'texture',
        description: 'RGB at the original UVs; nearby luminance controls how much paint the knife leaves behind',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter}: CanvasSurface) {
    const sway = mx_noise_float(position.mul(vec2(7, 9))).mul(0.026)
    const first = vec2(position.dot(vec2(0.94, 0.342)), position.dot(vec2(-0.342, 0.94)).add(sway))
    const second = vec2(position.dot(vec2(0.966, -0.259)), position.dot(vec2(0.259, 0.966)).sub(sway)).add(vec2(0.041, 0.022))
    const body = fine(0.026).toVar()
    const scores = fine(0.004).toVar()
    const lay = knifePass(first, scores, 29).max(knifePass(second, scores, 67).mul(0.79)).toVar()
    // Blur only the height guide, never the displayed image. Its footprint does not
    // depend on the portrait’s resolution and can’t become smaller than a screen pixel.
    const span = uvPerMeter.mul(0.058).max(uv().fwidth())
    const guide = luminance(texture(map).grad(vec2(span.x, 0), vec2(0, span.y)).rgb).max(0).sqrt()
    const load = mix(float(0.3), lay, body).mul(guide.mul(0.48).add(0.62)).toVar()
    const wet = load.smoothstep(0.04, 1.05).toVar()
    const normal = heightNormal(load.mul(0.0062).mul(body))
    material.colorNode = image.mul(wet.mul(0.09).add(0.91))
    material.normalNode = normal
    material.roughnessNode = wet.mul(-0.37).add(0.72)
    material.clearcoatNode = wet.mul(0.43).add(0.14)
    material.clearcoatNormalNode = normal
    material.clearcoatRoughnessNode = wet.mul(-0.17).add(0.42)
  }
}
