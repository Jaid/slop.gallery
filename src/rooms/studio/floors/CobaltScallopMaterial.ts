import type {StudioFloorOptions} from '../finishes.ts'
import type {Node} from 'three/webgpu'

import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, select, vec2} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import StudioFloorMaterial, {floorCoordinates, jointBand} from './StudioFloorMaterial.ts'

const halfSpan = 0.14
const rise = 0.094
const radius = (halfSpan ** 2 + rise ** 2) / (2 * rise)
const spring = radius - rise

/** Glazed stoneware scales. Each arc meets the two arcs below it; cobalt pools in the molded rims. */
export default class CobaltScallopMaterial extends StudioFloorMaterial {
  constructor({center, reflections}: StudioFloorOptions) {
    const {point, footprint} = floorCoordinates(center)
    const rowAt = point.y.div(rise)
    const row = rowAt.floor().toVar()
    const z = rowAt.fract().mul(rise).toVar()
    const stagger = row.mod(2).mul(0.5)
    const column = point.x.div(2 * halfSpan).add(stagger).toVar()
    const alternate = point.x.div(2 * halfSpan).add(float(0.5).sub(stagger)).toVar()
    const x = column.fract().sub(0.5).abs().mul(2 * halfSpan).toVar()
    const otherX = alternate.fract().sub(0.5).abs().mul(2 * halfSpan).toVar()
    const crown = float(radius ** 2).sub(x.mul(x)).sqrt()
    const own = z.add(crown).greaterThanEqual(radius)
    const tile = mx_cell_noise_vec3(vec2(select(own, column.floor(), alternate.floor()), select(own, row, row.sub(1)))).toVar()
    // Closest point on a finite arc: project onto the circle, or, beyond its endpoints,
    // measure to the arc’s tip. Three rows cover both sides of every rim and every three-way join.
    const arcDistance = (across: Node<'float'>, up: Node<'float'>) => select(
      across.mul(spring).lessThan(up.mul(halfSpan)),
      vec2(across, up).length().sub(radius).abs(),
      vec2(across.sub(halfSpan), up.sub(spring)).length(),
    )
    const up = float(radius).sub(z)
    const seam = arcDistance(x, up).min(arcDistance(otherX, up.add(rise))).min(arcDistance(otherX, up.sub(rise))).toVar()
    const joint = jointBand(seam, 0.00145, footprint).mul(visibleDetail(footprint, rise)).toVar()
    const roll = seam.smoothstep(0.001, 0.0055).toVar()
    const glaze = mx_noise_float(point.mul(58)).mul(visibleDetail(footprint, 0.021)).toVar()
    const soft = mx_noise_float(point.mul(9).add(9)).toVar()
    const face = mix(color(0x1E_41_66), color(0x4B_91_9F), tile.x.mul(0.59).add(soft.mul(0.24)).add(0.17))
    const pooled = mix(color(0x60_8D_98), color(0x16_36_59), roll.smoothstep(0.1, 0.88))
    const glazed = mix(pooled, face, seam.smoothstep(0.004, 0.021)).mul(glaze.mul(0.1).add(1))
    const tileBody = roll.mul(0.00135).add(soft.mul(0.00065)).add(glaze.mul(0.000045))
    super('cobalt-scallop', {
      albedo: mix(glazed, color(0x35_47_5A), joint),
      height: tileBody.mul(visibleDetail(footprint, 0.032)),
      roughness: float(reflections ? 0.22 : 0.31).add(tile.y.mul(0.085)).add(glaze.mul(0.027)).add(joint.mul(0.46)),
      reflection: reflections ? {
        strength: 0.048,
        grazingStrength: 0.25,
        loss: 2.7,
        mask: joint.oneMinus().mul(roll.mul(0.5).add(0.5)),
      } : undefined,
    })
  }
}
