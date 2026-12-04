import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from '../lib/cells.ts'
import {stoneFootprint} from '../lib/stoneDetail.ts'

/** Each fracture wanders about a mean position. Measure from its displaced plane, not a regular grid line. */
function fractures(phase: Node<'float'>) {
  const i = phase.floor()
  const cut = (index: Node<'float'>) => cellRandom(vec3(index, 5, 1)).x.mul(0.86).add(0.07)
  const d = phase.fract().sub(cut(i))
  const slab = i.add(float(d.greaterThanEqual(0)))
  const across = phase.sub(slab.sub(1).add(cut(slab.sub(1))))
  const distance = across.min(slab.add(cut(slab)).sub(phase))
  return {
    across,
    distance,
    slab,
  }
}

/** Florentine pietra paesina, the landscape or “ruin” stone. Iron-stained beds interrupted by joints make ocher ramparts against a pale limestone sky. Honed rather than gloss-polished. */
export default class PaesinaStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.44})
    this.name = 'Pietra paesina'
    const p = positionGeometry
    const pixel = stoneFootprint()
    const fault = fractures(p.dot(vec3(5.2, 1.25, 2.15)).add(mx_noise_float(p.mul(1.35)).mul(0.36)))
    const spacing = fault.distance.div(5.8)
    const block = cellRandom(vec3(fault.slab, 7, 3))
    // Smaller joints splay off at an angle and die out, rather than breaking the top of the plinth into tiles.
    const splay = p.dot(vec3(1.72, -0.86, 3.8)).add(mx_noise_float(p.mul(0.8).add(5)).mul(0.35))
    const slip = cellRandom(vec3(splay.floor(), 3, 5)).z
    const stain = spacing.mul(25).negate().exp()
    const beds = p.dot(vec3(0.74, 1.86, -0.62)).add(mx_noise_float(p.mul(1.34)).mul(0.25))
    const fleck = mx_noise_float(p.mul(41)).mul(visibleDetail(pixel, 0.024))
    const wash = mx_noise_float(p.mul(2.6)).smoothstep(-0.75, 0.7)
    const course = beds.add(block.x.mul(0.67)).add(fault.across.mul(block.y.sub(0.5)).mul(0.39)).add(slip.mul(wash).mul(0.15)).sub(stain.mul(block.z).mul(0.035))
    const front = course.add(fleck.mul(0.0065)).fract()
    // Iron spreads in from the joints, depositing several tide marks. The last, sharp umber edge of one bed gives way to clear limestone before the next.
    const rock = front.smoothstep(0.005, 0.12).mul(front.smoothstep(0.57, 0.59).oneMinus())
    const ink = front.smoothstep(0.54, 0.568).mul(front.smoothstep(0.573, 0.589).oneMinus()).mul(wash.mul(0.45).add(0.42))
    const echo = front.sub(0.625).abs().smoothstep(0.002, 0.01).oneMinus().mul(visibleDetail(pixel, 0.016))
    const silt = mx_noise_float(vec3(p.x.mul(1.5), beds.mul(45), p.z.mul(1.5))).mul(visibleDetail(pixel, 0.022))
    const limestone = mix(color(hsl.integer(213, 11, 72)), color(hsl.integer(89, 29, 85)), wash)
    const tides = mx_noise_float(vec3(course.mul(16), p.x.mul(0.94), p.z.mul(0.94))).smoothstep(0.05, 0.49)
    const hillside = mix(color(hsl.integer(77, 58, 72)), color(hsl.integer(52, 48, 47)), wash.mul(0.27).add(tides.mul(0.44)).add(stain.mul(0.18)).add(silt.mul(0.14)).clamp())
    const branchDistance = splay.fract().sub(0.5).abs().negate().add(0.5).div(4.25)
    const joint = max(insideBy(spacing.sub(0.001), pixel), insideBy(branchDistance.sub(0.0007), pixel).mul(wash)).mul(visibleDetail(pixel, 0.009))
    const oxide = max(ink, max(echo.mul(wash).mul(0.56), joint.mul(0.66)))
    const grain = mx_noise_float(p.mul(143)).mul(visibleDetail(pixel, 0.007))
    this.colorNode = mix(mix(limestone, hillside, rock), color(hsl.integer(45, 50, 30)), oxide).mul(grain.mul(0.12).add(silt.mul(0.09)).add(fleck.mul(0.045)).add(1))
    this.roughnessNode = float(0.39).add(rock.mul(0.07)).add(joint.mul(0.14))
    this.normalNode = heightNormal(grain.mul(0.00009).sub(joint.mul(0.00032)))
  }
}
