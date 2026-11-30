import type {FloorOrigin} from './layout.ts'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, roughness, select, vec2} from 'three/tsl'

import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {leaf} from '../sdf.ts'
import {floorPlane, stripe, tileAt} from './layout.ts'

/** Rolled tread plate. Pairs of raised steel lugs wear bright at their crowns; mill scale survives down between them. */
export default class TreadPlateFloorMaterial extends PlanarMirrorMaterial {
  constructor(origin: FloorOrigin, reflections = true) {
    const {pixel, point} = floorPlane(origin)
    const width = 1.2
    const depth = 0.8
    const row = point.y.div(depth).floor()
    const plate = tileAt(point.add(vec2(row.mul(0.5).fract().mul(width), 0)), width, depth)
    const joint = stripe(plate.edge, 0.002, pixel)
    const roll = mx_cell_noise_float(plate.id)
    const millScale = mx_noise_float(point.mul(vec2(2, 5)).add(roll.mul(17))).mul(0.5).add(0.5)
    // A countersunk head at each corner. Keep the area around the fastener and the sheared edges clear of tread.
    const bolt = plate.local.abs().sub(vec2(width / 2 - 0.032, depth / 2 - 0.032))
    const radius = bolt.length()
    const stamping = plate.edge.smoothstep(0.012, 0.019).mul(radius.smoothstep(0.018, 0.026))
    const {id, local} = tileAt(plate.local, 0.064)
    const handed = select(id.x.add(id.y).mul(0.5).fract().lessThan(0.25), local.y, local.y.negate())
    const axial = local.x.add(handed).mul(Math.SQRT1_2)
    const cross = local.x.sub(handed).abs().mul(Math.SQRT1_2)
    const lug = leaf(vec2(axial, cross.sub(0.0068)), [0, 0], 0.03, 0.0051)
    const detail = visibleDetail(pixel, 0.019)
    const relief = lug.negate().smoothstep(-0.0005, 0.0045).mul(stamping).mul(detail)
    const bright = mix(float(0.12), insideBy(lug.add(0.001), pixel), detail).mul(stamping)
    super(null, {
      color: hsl.integer(0, 0, 100),
      envMapIntensity: 0.75,
      roughness: 0.57,
      reflection: reflections ? {
        strength: 0.04,
        grazingStrength: 0.22,
        loss: 4.5,
        mask: bright.mul(0.68).add(0.32).mul(joint.oneMinus()),
      } : undefined,
    })
    this.name = 'Blued steel tread plate'
    const head = insideBy(radius.sub(0.011), pixel)
    const angle = roll.mul(5).add(plate.local.x.sign())
    const slot = stripe(bolt.dot(vec2(angle.cos(), angle.sin())), 0.001, pixel).mul(insideBy(radius.sub(0.0085), pixel))
    const rim = stripe(radius.sub(0.0115), 0.0012, pixel)
    const brush = mx_noise_float(point.mul(vec2(4, 470))).mul(visibleDetail(pixel, 1 / 470))
    const pitting = mx_noise_float(point.mul(180)).mul(visibleDetail(pixel, 1 / 180))
    // Water creeps into the cut edges. Rust breaks into islands on the scale, clear of the burnished crowns.
    const crust = mx_noise_float(point.mul(52)).mul(visibleDetail(pixel, 1 / 52))
    const wetEdge = plate.edge.sub(crust.mul(0.011)).smoothstep(0.001, 0.021).oneMinus()
    const oxide = wetEdge.mul(millScale.add(crust.mul(0.22)).smoothstep(0.36, 0.64))
    const steel = mix(color(hsl.integer(249, 22, 27)), color(hsl.integer(233, 12, 49)), millScale.smoothstep(0.18, 0.78)).mul(roll.mul(0.24).add(0.88))
    const base = mix(steel, color(hsl.integer(43, 46, 33)).mul(crust.mul(0.3).add(1)), oxide)
    const drag = mx_noise_float(point.mul(vec2(3, 85)).add(roll.mul(33))).smoothstep(0.38, 0.68).mul(visibleDetail(pixel, 1 / 85))
    const worn = bright.mul(millScale.mul(0.65).add(0.35)).max(head.mul(0.67)).max(drag.mul(0.19))
    const face = mix(base, color(hsl.integer(226, 7, 72)), worn).mul(brush.mul(0.09).add(pitting.mul(0.08)).add(1))
    const recess = joint.max(rim).max(slot)
    this.colorNode = face.mul(recess.mul(-0.64).add(1))
    this.metalnessNode = mix(float(0.55).sub(oxide.mul(0.45)), float(0.9), worn).mul(recess.mul(-0.55).add(1))
    this.roughnessNode = mix(millScale.mul(0.12).add(oxide.mul(0.17)).add(0.59), float(0.39).add(brush.mul(0.07)), worn).add(recess.mul(0.09)).min(1)
    this.normalNode = heightNormal(relief.mul(0.0024).sub(recess.mul(0.0014)).add(pitting.mul(0.000055)).add(oxide.mul(crust).mul(0.0005)))
    // The blurred floor mirror already accounts for reflected objects. Don’t trace the same scene again as a bright metallic SSR over it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
