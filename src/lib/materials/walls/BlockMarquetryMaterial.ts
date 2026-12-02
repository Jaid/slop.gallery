import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {bitangentView, color, float, mix, mx_cell_noise_vec3, mx_noise_float, select, tangentView, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {turn} from '../sdf.ts'
import {wallPlane} from './wallPlane.ts'

/** length of one side of an inlaid cube, in meters */
const side = 0.28
/** One family of parallel veneer lozenges. Their centers form two staggered rows; the other two families are this one turned by ±⅓ of a turn. */
function lozenge(p: Node<'vec2'>) {
  const period = vec2(side * Math.sqrt(3), side * 3)
  const grid = p.sub(vec2(0, side / 2)).div(period)
  const even = grid.add(0.5).fract().sub(0.5).mul(period)
  const odd = grid.fract().sub(0.5).mul(period)
  const axis = vec2(0.5, Math.sqrt(3) / 2)
  const a = even.abs().dot(axis)
  const b = odd.abs().dot(axis)
  const q = select(a.lessThan(b), even, odd)
  return {
    d: a.min(b).sub(side * Math.sqrt(3) / 4),
    id: p.sub(q).div(period).mul(2).round(),
    q,
  }
}

/** Flush tumbling-block marquetry: three species of veneer, with a separate flitch and grain direction on each apparent face. */
export default class BlockMarquetryMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      name: 'Tumbling-block marquetry',
      roughness: 0.4,
    })
    const {p, pixel, toView} = wallPlane()
    const maple = lozenge(p)
    const pear = lozenge(turn(p, 2 * Math.PI / 3))
    const walnut = lozenge(turn(p, -2 * Math.PI / 3))
    const m = insideBy(maple.d, pixel)
    const b = insideBy(pear.d, pixel)
    const w = insideBy(walnut.d, pixel)
    const species = color(hsl.integer(75, 47, 65)).mul(m).add(color(hsl.integer(55, 51, 54)).mul(b)).add(color(hsl.integer(44, 39, 44)).mul(w)).div(m.add(b).add(w))
    // Shade only the leaf of veneer under this pixel, in coordinates running along and across its long diagonal.
    const top = maple.d.lessThan(0)
    const left = pear.d.lessThan(0)
    const q = select(top, maple.q, select(left, pear.q, walnut.q))
    const id = select(top, maple.id, select(left, pear.id.add(113), walnut.id.sub(91)))
    const flitch = mx_cell_noise_vec3(id)
    const wood = vec2(q.x.add(flitch.z.sub(0.5).mul(0.61)), q.y.add(flitch.x.mul(0.19)).add(0.24))
    const bend = mx_noise_float(wood.mul(vec2(4.2, 8)).add(flitch.y.mul(20)))
    // The long cathedral arches are a slightly wandering section through nested growth rings; open pores split along them.
    const radius = vec2(wood.x.mul(0.42), wood.y.add(bend.mul(0.021))).length()
    const ring = radius.mul(flitch.y.mul(97).add(312)).add(bend.mul(2)).cos().mul(0.5).add(0.5).pow(3)
    const latewood = mix(float(0.3125), ring, visibleDetail(pixel, 0.016))
    const pores = mx_noise_float(wood.mul(vec2(29, 285)).add(flitch.z.mul(40))).smoothstep(0.19, 0.56).mul(visibleDetail(pixel, 0.006))
    const tone = flitch.x.mul(0.18).add(1.01).sub(latewood.mul(0.28)).sub(pores.mul(0.22)).add(bend.mul(0.08))
    // A dark, narrow glue line between the pieces, not a bevel on the imaginary cube.
    const edge = maple.d.min(pear.d).min(walnut.d).negate()
    const glue = insideBy(edge.sub(0.0012), pixel).sub(insideBy(edge.add(0.0012), pixel))
    this.colorNode = mix(species.mul(tone), color(hsl.integer(48, 38, 29)), glue)
    this.roughnessNode = float(0.39).add(flitch.y.mul(0.1)).add(latewood.mul(0.1)).add(pores.mul(0.19)).add(glue.mul(0.12))
    // The satin sheen follows the fibers of the veneer rather than running straight across all three faces of a block.
    const grain = toView(select(top, vec2(1, 0), vec2(-0.5, select(left, float(Math.sqrt(3) / 2), float(-Math.sqrt(3) / 2)))))
    this.anisotropyNode = vec2(grain.dot(tangentView), grain.dot(bitangentView as unknown as Node<'vec3'>)).mul(0.64)
    this.normalNode = heightNormal(bend.mul(0.00018).sub(pores.mul(0.00017)).sub(latewood.mul(0.00009)).sub(glue.mul(0.00018)))
  }
}
