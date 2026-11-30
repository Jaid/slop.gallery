import type {FloorOrigin} from './layout.ts'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, select, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {floorPlane, stripe} from './layout.ts'

const width = 0.9
/** Four full rush mats around a square half mat; only the long edges carry a woven indigo binding. */
export default class TatamiFloorMaterial extends MeshPhysicalNodeMaterial {
  constructor(origin: FloorOrigin) {
    super({
      roughness: 0.84,
      specularIntensity: 0.52,
    })
    this.name = 'Indigo-bound tatami'
    const {pixel, point} = floorPlane(origin)
    const bay = point.div(3 * width)
    const p = bay.fract().mul(3)
    // AAB / DEB / DCC: find a single weaving frame across both squares of each full mat.
    const north = p.y.lessThan(1).and(p.x.lessThan(2))
    const east = p.x.greaterThanEqual(2).and(p.y.lessThan(2))
    const south = p.y.greaterThanEqual(2).and(p.x.greaterThanEqual(1))
    const west = p.x.lessThan(1).and(p.y.greaterThanEqual(1))
    const corner = select(north, vec2(0), select(east, vec2(2, 0), select(south, vec2(1, 2), select(west, vec2(0, 1), vec2(1)))))
    const turned = east.or(west)
    const half = corner.x.equal(1).and(corner.y.equal(1))
    const local = p.sub(corner).mul(width)
    const loom = select(turned, local.yx, local)
    const along = loom.x
    const across = loom.y
    const selvage = across.min(float(width).sub(across))
    const end = along.min(select(half, float(width), float(2 * width)).sub(along))
    const edge = end.min(selvage)
    const cloth = insideBy(selvage.sub(0.032), pixel)
    const joint = stripe(edge, 0.0015, pixel)
    const lot = mx_cell_noise_float(bay.floor().mul(3).add(corner))
    // Rushes laid across the width. Each swells over, then tucks under the next warp cord; adjacent rushes take opposite lifts.
    const reedPeriod = 0.0036
    const cordPeriod = 0.016
    const reed = along.div(reedPeriod)
    const crown = reed.mul(2 * Math.PI).cos().negate().mul(visibleDetail(pixel, reedPeriod))
    const lift = across.mul(2 * Math.PI / cordPeriod).cos().mul(reed.mul(Math.PI).sin()).mul(visibleDetail(pixel, reedPeriod))
    const rib = across.mul(4 * Math.PI / cordPeriod).cos().mul(visibleDetail(pixel, cordPeriod / 2))
    const straw = mx_noise_float(loom.mul(vec2(180, 2)).add(lot.mul(29))).mul(visibleDetail(pixel, 0.009))
    const dye = mx_noise_float(loom.mul(vec2(8, 1.8)).add(lot.mul(43)))
    // The roots and tips just inside the binding cure paler than the middle of the rushes.
    const bleached = lot.mul(0.65).add(selvage.smoothstep(0.032, 0.23).oneMinus().mul(0.35))
    const rush = mix(color(hsl.integer(103, 36, 63)), color(hsl.integer(83, 42, 71)), bleached).mul(straw.mul(0.28).add(dye.mul(0.12)).add(crown.mul(0.11)).add(lift.mul(0.07)).add(rib.mul(0.06)).add(1))
    // A chain of little flax diamonds and a guard thread are woven into the hem, not into the rush.
    const diamond = along.div(0.034).fract().sub(0.5).abs().mul(0.034).add(selvage.sub(0.016).abs()).sub(0.011)
    const brocade = stripe(diamond.mul(Math.SQRT1_2), 0.0012, pixel).max(stripe(selvage.sub(0.028), 0.0008, pixel))
    const twill = along.add(across.mul(2)).mul(2 * Math.PI / 0.0024).cos().mul(visibleDetail(pixel, 0.0012))
    const hem = mix(color(hsl.integer(255, 38, 22)), color(hsl.integer(86, 21, 54)), brocade.mul(twill.mul(0.12).add(0.85))).mul(twill.mul(0.18).add(1))
    this.colorNode = mix(rush, hem, cloth).mul(joint.mul(-0.55).add(1))
    this.roughnessNode = mix(dye.mul(0.055).add(0.82), float(0.89), cloth)
    // The elongated highlight turns with the rushes when the next mat lies crosswise.
    this.anisotropyNode = select(turned, vec2(0.5, 0), vec2(0, 0.5)).mul(cloth.mul(-0.75).add(1))
    const weave = crown.mul(0.00019).add(lift.mul(0.00011)).add(rib.mul(0.00022))
    const rounded = edge.smoothstep(0, 0.012).mul(lot.mul(0.0015).add(0.0028))
    this.normalNode = heightNormal(mix(weave, twill.mul(0.00006).add(0.0007), cloth).add(rounded))
  }
}
