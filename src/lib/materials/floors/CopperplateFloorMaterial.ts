import type {FloorOrigin} from './layout.ts'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, select, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {leaf} from '../sdf.ts'
import {floorPlane, stripe, tileAt} from './layout.ts'
import {planarMetalOutputs} from './planarMetalOutputs.ts'

/** Copper treadplate in half bond. Traffic rubs the lentil-shaped crowns bright; blue-green oxides stay in the low areas and around the slotted fasteners. */
export default class CopperplateFloorMaterial extends PlanarMirrorMaterial {
  constructor(origin: FloorOrigin, reflections: boolean) {
    const {point: p, pixel} = floorPlane(origin)
    const plate = tileAt(p, 0.96, 0.64, true)
    const joint = stripe(plate.edge, 0.0018, pixel)
    // The tread dies into an untooled margin on each sheet. Its alternate rows face opposite ways.
    const pitch = 0.08
    const row = plate.local.y.div(pitch).floor()
    const odd = row.mul(0.5).fract()
    const at = plate.local.div(pitch).add(vec2(odd, 0)).fract().sub(0.5).mul(pitch)
    const lentil = leaf(vec2(at.x, select(odd.lessThan(0.25), at.y, at.y.negate())), [0, 0], 0.031, 0.009, Math.PI / 4)
    const margin = plate.edge.smoothstep(0.035, 0.044)
    const tread = insideBy(lentil, pixel).mul(margin)
    const crown = lentil.negate().div(0.009).clamp(0, 1).mul(margin)
    const moisture = mx_noise_float(p.mul(6).add(plate.roll(1).mul(30))).add(mx_noise_float(p.mul(28)).mul(0.34))
    const grit = mx_noise_float(p.mul(190)).mul(visibleDetail(pixel, 0.009))
    // A dark annular seat and a domed head with a slot at a different angle on each corner.
    const screw = plate.local.abs().sub(vec2(0.48 - 0.023, 0.32 - 0.023))
    const radius = screw.length()
    const head = insideBy(radius.sub(0.009), pixel).mul(visibleDetail(pixel, 0.03))
    const rim = stripe(radius.sub(0.009), 0.0011, pixel)
    const angle = plate.roll(3).mul(2 * Math.PI).add(plate.local.x.sign()).add(plate.local.y.sign().mul(2))
    const slot = stripe(screw.dot(vec2(angle.cos(), angle.sin())), 0.0011, pixel).mul(head)
    const recess = rim.max(slot).max(joint)
    // Water lingers along the sheet edges and at the foot of a lug. Footfalls keep exposed crowns and the center of each plate bright.
    const damp = mx_noise_float(p.mul(vec2(1.8, 0.93))).smoothstep(-0.44, 0.46)
    const trapped = plate.edge.smoothstep(0.012, 0.14).oneMinus().mul(damp.mul(0.51).add(0.24)).add(lentil.abs().smoothstep(0.001, 0.017).oneMinus().mul(margin).mul(0.24))
    const tarnish = moisture.mul(0.45).add(trapped).add(plate.roll(2).mul(0.24)).add(grit.mul(0.12)).sub(crown.mul(1.2))
    const oxide = tarnish.smoothstep(0.13, 0.53)
    const verdigris = tarnish.smoothstep(0.47, 0.83)
    const bare = oxide.oneMinus().max(head).mul(recess.oneMinus())
    super(null, {
      color: hsl.integer(0, 0, 100),
      envMapIntensity: 0.65,
      roughness: 0.43,
      reflection: reflections ? {
        strength: 0.1,
        grazingStrength: 0.22,
        loss: 3.2,
        mask: bare,
      } : undefined,
    })
    this.name = 'Verdigris treadplate'
    const copper = mix(color(hsl.integer(45, 55, 54)), color(hsl.integer(53, 70, 69)), tread.max(head).mul(0.8).add(plate.roll(4).mul(0.2)))
    const patina = mix(color(hsl.integer(42, 32, 32)), color(hsl.integer(169, 28, 46)), verdigris)
    const brushed = mx_noise_float(vec3(p.mul(vec2(22, 480)), plate.roll(5))).mul(visibleDetail(pixel, 0.005))
    this.colorNode = mix(mix(patina, copper, bare), color(hsl.integer(63, 17, 17)), recess).mul(grit.mul(0.08).add(brushed.mul(0.07)).add(1))
    this.metalnessNode = bare.mul(0.79)
    this.mrtNode = planarMetalOutputs()
    this.roughnessNode = mix(float(0.82), float(0.44).sub(crown.mul(0.17)).add(brushed.mul(0.09)), bare)
    const relief = crown.mul(crown.mul(-0.5).add(1)).mul(0.0056).add(radius.div(0.009).clamp(0, 1).pow(2).oneMinus().mul(0.0018)).sub(recess.mul(0.0013))
    this.normalNode = heightNormal(relief.add(brushed.mul(0.00006)).add(grit.mul(verdigris).mul(0.00021)))
  }
}
