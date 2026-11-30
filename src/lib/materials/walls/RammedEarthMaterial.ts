import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_cell_noise_vec3, mx_noise_float, positionWorld, select, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'

/** Pisé in ocher, red earth and buff. Each load of soil was tipped, spread unevenly and tamped down over the last. */
export default class RammedEarthMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Rammed earth',
      roughness: 0.94,
    })
    // A cut through a volume, not stripes on each face: lifts carry on around corners, and the ceiling cuts across one.
    const p = positionWorld
    const width = p.fwidth()
    const pixel = width.x.max(width.y).max(width.z)
    const drift = mx_noise_float(p.mul(vec3(0.53, 1.1, 0.53)))
    const clods = mx_noise_float(p.mul(vec3(3.5, 1.8, 3.5)))
    const grit = mx_noise_float(p.mul(77)).mul(visibleDetail(pixel, 0.018))
    const level = p.y.add(drift.mul(0.117)).add(clods.mul(0.023)).add(grit.mul(0.0038))
    const course = level.div(0.34)
    const lift = course.floor()
    const t = course.fract()
    // Mix the last few fines of the old load into the new one at the rammer line.
    const batch = mix(mx_cell_noise_float(lift.sub(1)), mx_cell_noise_float(lift), t.smoothstep(0, 0.1))
    const soil = mix(color(hsl.integer(45, 46, 49)), color(hsl.integer(72, 41, 66)), batch)
    // Pale lenses of sand feather out where the shovel ran empty, rather than striping the wall all the way across.
    const supply = mx_noise_float(vec3(p.x.mul(0.85), lift.add(2), p.z.mul(0.85)))
    const spread = supply.mul(0.22).add(0.043)
    const lens = t.sub(mx_cell_noise_float(lift.add(83)).mul(0.41).add(0.24)).abs().sub(spread).smoothstep(-0.018, 0.062).oneMinus()
    const lamina = mx_noise_float(vec3(p.x.mul(2.2), level.mul(49), p.z.mul(2.2))).mul(visibleDetail(pixel, 0.032))
    // Gravel segregates in pockets at the foot of a lift. Between them the form has left fine, nearly flat pressed silt.
    const gravel = t.smoothstep(0, 0.055).mul(t.smoothstep(0.12, 0.48).oneMinus()).mul(clods.smoothstep(-0.18, 0.42))
    // A cut through scattered angular clasts. Rotate their 3D lattice so no straight wall can miss an entire plane of them.
    const cells = vec3(p.dot(vec3(0.8, 0, 0.6)), p.dot(vec3(-0.36, 0.8, 0.48)), p.dot(vec3(-0.48, -0.6, 0.64))).div(0.023)
    const roll = mx_cell_noise_vec3(cells)
    const q = cells.fract().sub(roll.mul(0.42).add(0.29)).mul(vec3(1, 1.26, 1.5))
    const facet = q.length().max(q.abs().dot(vec3(0.78, 0.96, 0.83)))
    const radius = roll.x.mul(0.13).add(0.15)
    const deposit = gravel.mul(visibleDetail(pixel, 0.014))
    const chip = insideBy(facet.sub(radius).mul(0.023), pixel).mul(deposit)
    const dome = facet.div(radius).pow2().oneMinus().max(0).pow2().mul(deposit)
    const socket = roll.z.lessThan(0.28)
    const joint = t.min(t.oneMinus()).smoothstep(0, 0.04).oneMinus().mul(visibleDetail(pixel, 0.027))
    const clay = mix(soil, color(hsl.integer(72, 36, 70)), lens.mul(0.65)).mul(lamina.mul(0.12).add(clods.mul(0.07)).add(grit.mul(0.09)).sub(joint.mul(0.1)).add(1))
    const pebble = mix(color(hsl.integer(54, 24, 49)), color(hsl.integer(75, 25, 67)), roll.y)
    this.colorNode = mix(clay, select(socket, clay.mul(0.68), pebble), chip)
    this.roughnessNode = float(0.96).sub(chip.mul(0.09)).sub(joint.mul(0.06))
    this.normalNode = heightNormal(clods.mul(0.0009).add(lamina.mul(0.00038)).add(grit.mul(0.00015)).add(dome.mul(select(socket, float(-0.0014), float(0.0009)))).sub(joint.mul(0.0011)))
  }
}
