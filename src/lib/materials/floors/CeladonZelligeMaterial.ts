import {color, float, mix, mx_noise_float, mx_worley_noise_vec2, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {floorPlane, floorRandom, isotropicFootprint, stripe} from './layout.ts'

/** Edge of a hand-cut tile in meters. */
const tile = 0.21

/** Hand-glazed green earthenware: slightly uneven squares, pools of dark glaze and a close web of crazing. */
export default class CeladonZelligeMaterial extends PlanarMirrorMaterial {
  constructor(origin: readonly [number, number], reflections: boolean) {
    const {point} = floorPlane(origin)
    const footprint = isotropicFootprint(point)
    // Both sides of a joint read the same warp, so imperfect tiles still fit together.
    const warp = vec2(mx_noise_float(point.mul(4.8)), mx_noise_float(point.mul(5.3).add(21))).mul(0.008)
    const coordinates = point.add(warp).div(tile).toVar('zelligeCoordinates')
    const cell = coordinates.floor().toVar('zelligeCell')
    const local = coordinates.fract().sub(0.5).mul(tile).toVar('zelligeLocal')
    const halfSize = floorRandom(cell, 10_907).mul(0.0018).add(tile / 2 - 0.0035)
    const corner = floorRandom(cell, 15_421).mul(0.004).add(0.002)
    const box = local.abs().sub(halfSize.sub(corner)).toVar('zelligeRoundedBox')
    const chip = mx_noise_float(point.mul(62)).smoothstep(0.22, 0.52).mul(0.0022).mul(visibleDetail(footprint, 0.03))
    const edge = box.max(0).length().add(box.x.max(box.y).min(0)).sub(corner).add(chip).negate().toVar('zelligeEdge')
    const face = insideBy(edge.negate(), footprint).toVar('zelligeFace')
    const resolved = visibleDetail(footprint, tile)
    super(null, {
      color: 0xFF_FF_FF,
      roughness: 0.28,
      reflection: reflections ? {
        strength: 0.045,
        grazingStrength: 0.25,
        loss: 2.4,
        mask: face,
      } : undefined,
    })
    this.name = 'Celadon zellige'
    const seed = floorRandom(cell, 37_151).mul(73).toVar('zelligeSeed')
    const tileTone = floorRandom(cell, 4987)
    const tint = floorRandom(cell, 62_881)
    const form = mx_noise_float(vec3(local.mul(vec2(8, 11)), seed)).toVar('zelligeForm')
    const flow = mx_noise_float(vec3(local.mul(vec2(19, 13)), seed.add(4))).mul(visibleDetail(footprint, 0.058)).toVar('zelligeFlow')
    const shade = tileTone.mul(0.76).add(form.mul(0.23)).add(flow.mul(0.19)).add(0.12).clamp()
    const glaze = mix(mix(color(0x21_5B_50), color(0x24_70_7A), tint.mul(0.65)), color(0x99_BE_9F), shade)
    // Glaze darkens in hollows and at the rim. Both affect the shape of the specular highlight, not just the color.
    const pooled = edge.add(flow.mul(0.004)).smoothstep(0.001, 0.01).oneMinus().mul(0.32).mul(visibleDetail(footprint, 0.04))
      .add(form.add(flow.mul(0.5)).smoothstep(-0.42, 0.13).oneMinus().mul(0.21)).toVar('zelligePool')
    const fracturePoint = local.mul(104).add(vec2(seed, seed.mul(0.69))).add(flow.mul(0.19))
    const cells = mx_worley_noise_vec2(fracturePoint, 1).toVar('zelligeCrackle')
    const cracks = stripe(cells.y.sub(cells.x).div(104), 0.00024, footprint).mul(visibleDetail(footprint, 0.012)).mul(form.smoothstep(-0.24, 0.29)).toVar('zelligeCracks')
    const pinholes = insideBy(cells.x.div(104).sub(0.00038), footprint).mul(visibleDetail(footprint, 0.004)).mul(flow.smoothstep(-0.15, 0.21)).toVar('zelligePinholes')
    const ceramic = mix(glaze, color(0x14_47_40), pooled).mul(cracks.mul(-0.28).sub(pinholes.mul(0.23)).add(1))
    const mortar = color(0x63_60_54).mul(flow.mul(0.11).add(1))
    this.colorNode = mix(color(0x61_91_84), mix(mortar, ceramic, face), resolved)
    this.roughnessNode = mix(float(0.86), float(0.29).sub(pooled.mul(0.16)).sub(flow.mul(0.042)).add(cracks.mul(0.13)), face)
    // A slight tilt, a pillowed face and the nicks of hand finishing, each tile independent of its neighbors.
    const slope = vec2(tint, tileTone).sub(0.5).mul(0.021)
    const pillowed = local.div(tile * 0.55).length().smoothstep(0.15, 1.24).oneMinus()
    const rise = float(0.0014).add(tileTone.mul(0.0012)).add(pillowed.mul(0.0015)).add(form.mul(0.0026)).add(flow.mul(0.0011)).add(local.dot(slope)).max(0.0004)
    const crown = edge.smoothstep(0, flow.mul(0.004).add(0.009)).mul(rise.sub(pinholes.mul(0.000055))).mul(visibleDetail(footprint, 0.026))
    this.normalNode = heightNormal(crown)
  }
}
