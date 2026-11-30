import type {StudioFloorOptions} from '../finishes.ts'

import {color, float, mix, mx_cell_noise_float, mx_noise_float, select, vec2} from 'three/tsl'

import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import StudioFloorMaterial, {floorCoordinates, jointBand} from './StudioFloorMaterial.ts'

const panel = [0.96, 0.72] as const
const treadPitch = 0.053

/** Bluish blackened steel sheets with alternating punched treads, burnished crowns and recessed fasteners. */
export default class TreadSteelMaterial extends StudioFloorMaterial {
  constructor({center, reflections}: StudioFloorOptions) {
    const {point, footprint} = floorCoordinates(center)
    const sheets = point.div(vec2(...panel)).add(0.5).toVar()
    const local = sheets.fract().sub(0.5).mul(vec2(...panel)).toVar()
    const rim = vec2(panel[0] / 2, panel[1] / 2).sub(local.abs()).toVar()
    const edge = rim.x.min(rim.y).toVar()
    const joint = jointBand(edge, 0.0019, footprint).toVar()
    const easing = edge.smoothstep(0.0015, 0.005).oneMinus().mul(visibleDetail(footprint, 0.013))
    const sheetTone = mx_cell_noise_float(sheets.floor())
    // The stamp grid is diagonal to the panel edges. Alternate long axes in a checkerboard.
    const grid = vec2(point.x.add(point.y), point.y.sub(point.x)).mul(Math.SQRT1_2 / treadPitch).toVar()
    const stamp = grid.floor().toVar()
    const offset = grid.fract().sub(0.5).mul(treadPitch).toVar()
    const turn = stamp.x.add(stamp.y).mod(2).equal(0)
    const d = select(turn, offset.abs(), offset.yx.abs()).toVar()
    const lozenge = vec2(d.x.sub(0.011).max(0), d.y.mul(1.23)).length().sub(0.008).toVar()
    const centerOfStamp = local.sub(vec2(offset.x.sub(offset.y), offset.x.add(offset.y)).mul(Math.SQRT1_2)).abs()
    // Test the stamp center so the clear strip around a panel never cuts a tread in two.
    const stamped = centerOfStamp.x.lessThan(panel[0] / 2 - 0.052).and(centerOfStamp.y.lessThan(panel[1] / 2 - 0.052))
    const resolved = visibleDetail(footprint, 0.041)
    const tread = insideBy(lozenge, footprint).mul(select(stamped, float(1), float(0))).mul(resolved).toVar()
    const crown = lozenge.smoothstep(-0.0065, 0).oneMinus().mul(tread).toVar()
    const fastener = rim.sub(0.031).toVar()
    const screw = fastener.length().toVar()
    const seat = insideBy(screw.sub(0.0115), footprint).mul(visibleDetail(footprint, 0.04)).toVar()
    const head = insideBy(screw.sub(0.0087), footprint).mul(seat).toVar()
    const bit = fastener.y.abs().max(fastener.x.abs().mul(Math.sqrt(3) / 2).add(fastener.y.abs().mul(0.5)))
    const socket = insideBy(bit.sub(0.0029), footprint).mul(head).toVar()
    const scuff = mx_noise_float(vec2(point.x.mul(37).add(point.y.mul(52)), point.y.mul(8))).mul(visibleDetail(footprint, 0.009)).toVar()
    const oxide = mx_noise_float(point.mul(5.8).add(3)).mul(0.28).add(sheetTone.mul(0.32)).add(0.34).toVar()
    const steel = mix(color(0x40_49_54), color(0x73_7F_89), oxide).mul(scuff.mul(0.16).add(1))
    const worn = mix(steel, color(0xA3_AD_B1), crown.mul(0.16))
    const plate = mix(worn, mix(color(0x25_2B_34), color(0x6B_77_80), head.mul(socket.oneMinus())), seat)
    const roughness = float(0.59).add(oxide.mul(0.08)).sub(crown.mul(0.19)).add(joint.mul(0.17)).add(scuff.mul(0.09))
    const screwHeight = screw.smoothstep(0.007, 0.0115).oneMinus().mul(-0.00085).add(head.mul(0.0005)).sub(socket.mul(0.00028))
    super('tread-steel', {
      albedo: mix(plate, color(0x1E_24_2B), joint),
      height: crown.mul(0.00145).sub(easing.mul(0.001)).add(screwHeight.mul(visibleDetail(footprint, 0.04))).add(scuff.mul(0.000045)),
      metalness: float(0.68).add(crown.mul(0.15)).sub(joint.mul(0.58)),
      roughness,
    })
    if (reflections) {
      // The oxide is dark: it must not reflect as brightly as a polished metal with the same metalness.
      this.mrtNode = new MaterialOutputsNode({metalrough: vec2(crown.mul(0.13).add(0.045), roughness)})
    }
  }
}
