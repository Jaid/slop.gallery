import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_cell_noise_vec3, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import foilAngles from '../lib/foilAngles.ts'
import imagePatch from '../lib/imagePatch.ts'

/** the side of a rhombus and the width of a split straw, in meters at scale 1 */
export const blockSide = 0.046
export const ribbonWidth = blockSide / 12
const root3 = Math.sqrt(3)
const jointWidth = 0.00055

/** The material’s settings, also accepted as live uniforms by the painter. */
export type MarquetryKnobs = {
  luster: Amount
  scale: Amount
}

export default function paintMarquetry(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, {luster, scale}: MarquetryKnobs) {
  const {fine, footprint, image, position, uvPerMeter, view} = surface
  // The nearest center on a triangular lattice bounds a hexagon. Split it between three alternating corners to get a parquet of 60° rhombi without overlaps or gaps.
  const grid = position.div(blockSide)
  const period = vec2(root3, 3)
  const centered = (shift: number) => grid.div(period).add(shift + 0.5).fract().sub(0.5).mul(period)
  const a = centered(0)
  const b = centered(0.5)
  const local = a.dot(a).lessThan(b.dot(b)).select(a, b)
  const side = vec2(local.x.lessThan(0).select(-root3 / 2, root3 / 2), 0.5)
  const short = local.dot(side).greaterThan(local.y.negate()).select(side, vec2(0, -1))
  const long = vec2(short.y.negate(), short.x)
  const along = local.dot(short)
  const alongGrain = local.dot(long)
  const spread = alongGrain.abs().div(root3)
  // In unit rhombus coordinates the point is (along ± spread). Convert its inset along those axes to perpendicular distance to the joint.
  const inset = along.min(along.oneMinus()).sub(spread).mul(blockSide * root3 / 2)
  const pixel = footprint.div(scale).max(0.000001)
  const joint = insideBy(inset.sub(pixel.max(jointWidth).mul(0.5)), pixel).mul(float(jointWidth).div(pixel).min(1))
  const block = fine(blockSide)
  const cuts = fine(ribbonWidth)
  const strip = along.mul(blockSide / ribbonWidth)
  const reed = strip.floor().clamp(0, blockSide / ribbonWidth - 1)
  const strawId = vec3(grid.sub(local).mul(16).round(), reed.add(short.x.sign().mul(64)))
  const variation = mx_cell_noise_vec3(strawId)
  // Splice at most every third of a block. Each piece has one dye, sampled at its center, clipped to its rhombus – the picture is assembled out of straw, not drawn over the joins.
  const middle = reed.add(0.5).mul(ribbonWidth / blockSide)
  const reach = middle.min(middle.oneMinus()).mul(root3)
  const midpoint = alongGrain.mul(3).add(variation.x).floor().add(0.5).sub(variation.x).div(3).clamp(reach.negate(), reach)
  const offset = short.mul(middle.sub(along)).add(long.mul(midpoint.sub(alongGrain))).mul(blockSide).mul(scale)
  const sampled = imagePatch(surface, float(ribbonWidth).mul(scale))(uv().add(offset.mul(uvPerMeter)))
  const dye = mix(image, sampled, cuts)
  // A cylinder of fibers reflects most strongly when the half vector lies across, rather than along, its axis. As the lamp or the viewer moves, the three sets of splints take turns lighting up.
  const {half, facing} = foilAngles(view)
  const skew = variation.y.sub(0.5).mul(0.09).mul(cuts)
  const flash = half.xy.dot(long).add(skew).pow2().mul(-34).exp()
  const silk = mix(float(0.32), flash, block).mul(facing).mul(luster)
  const roll = strip.fract().mul(2 * Math.PI)
  // Sort pale, honey and toasted straw by cut. The blocks still read in diffuse light; their satin flash follows the real lamp independently.
  const stain = vec3(0.13, 0.18, 0.23).mul(short.x).mul(block).add(1)
  const straw = dye.mul(stain).mul(vec3(0.96, 0.86, 0.65)).mul(roll.cos().mul(0.08).add(variation.z.sub(0.5).mul(0.2)).mul(cuts).add(0.86))
  const ribbon = straw.add(dye.mul(0.38).add(vec3(0.23, 0.14, 0.055)).mul(silk))
  material.colorNode = mix(ribbon, vec3(0.084, 0.044, 0.019), joint.mul(block).mul(0.8))
  material.normalNode = slopeNormal(short.mul(roll.sin().mul(cuts).mul(0.14).add(block.mul(0.065))))
  material.anisotropyNode = long.mul(block).mul(luster).mul(0.84)
  material.roughness = 0.39
  material.clearcoat = 0.28
  material.clearcoatRoughness = 0.32
}
