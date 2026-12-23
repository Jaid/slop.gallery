import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, Fn, If, int, Loop, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, struct, time, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {glints} from '../../lib/glints.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

const grid = vec2(70, 8)
const cellSize = vec2(knotLength / 70, knotCircumference / 8)
/** One sheet of methane pancakes. All sheets share their columns, so the discs pile up into the leaning stacks that gas leaves while the ice thickens. */
function bubbleSheet(position: Node<'vec2'>, sheet: number, footprint: Node<'float'>) {
  const cell = position.div(cellSize)
  const id = wrapCell(cell.floor(), grid)
  const column = cellNoiseVec3(vec3(id.add(0.5), 31.5))
  const own = cellNoiseVec3(vec3(id.add(0.5), sheet + 50.5))
  const drift = own.xy.sub(0.5).mul(0.012)
  const local = cell.fract().sub(0.5).mul(cellSize).sub(column.xy.sub(0.5).mul(0.03)).sub(drift)
  const wobble = atan(local.y, local.x.add(0.000001)).mul(3).add(own.x.mul(6)).sin().mul(0.05).add(1)
  const radius = local.length().mul(wobble)
  const size = own.y.mul(own.y).mul(0.022).add(0.006).mul(column.z.mul(0.7).add(0.5))
  const present = column.z.step(0.38).mul(own.z.step(0.22))
  const soft = footprint.add(0.0006)
  const disc = radius.smoothstep(size.sub(soft), size.add(soft)).oneMinus().mul(present)
  const relative = radius.div(size).clamp()
  return {
    /** Thin in the middle and bright along the rounded rim, like a lens of gas. */
    alpha: disc.mul(relative.pow(3).mul(0.55).add(0.4)),
    light: local.div(size).dot(vec2(0.35, 0.7)).mul(0.35).add(relative.pow(6).mul(0.5)).add(0.6),
  }
}
const steps = 9
const Fractures = struct({
  curtain: 'vec3',
  veil: 'float',
}, 'Fractures')
type Member = <Type extends 'float' | 'vec3'>(name: string) => Node<Type>
const roughA = (q: Node<'vec3'>) => mx_noise_float(q.mul(13).add(8.1)).mul(0.09)
const roughB = (q: Node<'vec3'>) => mx_noise_float(q.mul(17).add(3.3)).mul(0.07)
const faceA = (q: Node<'vec3'>) => mx_noise_float(q.mul(4.3).add(1.7))
const faceB = (q: Node<'vec3'>) => mx_noise_float(q.mul(vec3(7.1, 5.2, 6.3)).add(23.4))
/** Two unrelated scalar fields. Their zero sets are the faces of the fissures. */
const crackA = (q: Node<'vec3'>) => faceA(q).add(roughA(q))
const crackB = (q: Node<'vec3'>) => faceB(q).add(roughB(q))
const march = Fn(([start, inward, depthLimit, song]: [Node<'vec3'>, Node<'vec3'>, Node<'float'>, Node<'float'>]) => {
  const curtain = vec3(0).toVar()
  const veil = float(1).toVar()
  // The fine octave is sampled once per ray. Its variation with depth is invisible, but would double the cost of the march.
  const rough = vec2(roughA(start), roughB(start)).toVar()
  const fields = (q: Node<'vec3'>) => vec2(faceA(q), faceB(q)).add(rough)
  const previous = fields(start).toVar()
  const from = float(0).toVar()
  Loop({
    start: int(1),
    end: int(steps),
    condition: '<=',
  }, ({i}) => {
    const to = float(i).div(steps).pow(1.3).mul(depthLimit).toVar()
    const current = fields(start.add(inward.mul(to))).toVar()
    for (const [index, [before, after]] of ([[previous.x, current.x], [previous.y, current.y]] as const).entries()) {
      If(before.mul(after).lessThan(0), () => {
        // Opposite signs, so the difference is never zero.
        const depth = before.div(before.sub(after)).mul(to.sub(from)).add(from).toVar()
        const hit = start.add(inward.mul(depth)).toVar()
        // Conchoidal ribs and patches where the two faces still touch
        const rib = mx_noise_float(hit.mul(vec3(38, 52, 44)).add(index * 9)).mul(0.5).add(0.5).toVar()
        const open = mx_noise_float(hit.mul(9).add(index * 31)).smoothstep(-0.28, 0.3)
        const reach = depth.div(depthLimit).oneMinus().clamp().toVar()
        const opacity = rib.mul(0.55).add(0.16).mul(open).mul(reach.mul(0.85).add(0.1)).toVar()
        const tint = mix(color(hsl.integer(222, 100, 52)), color(hsl.integer(195, 55, 95)), reach.pow(1.6))
        curtain.addAssign(tint.mul(rib.mul(0.7).add(0.45)).mul(song.mul(2.2).add(0.75)).mul(opacity).mul(veil))
        veil.mulAssign(opacity.oneMinus())
      })
    }
    previous.assign(current)
    from.assign(to)
  })
  return Fractures(curtain, veil)
})
/** Searches the refracted view ray for sign changes of both crack fields and composites every face it passes, front to back. */
function fractures(start: Node<'vec3'>, inward: Node<'vec3'>, depthLimit: number, song: Node<'float'>) {
  const result = (march(start, inward, float(depthLimit), song) as unknown as {toVar: () => {get: Member}}).toVar()
  return {
    curtain: result.get<'vec3'>('curtain'),
    veil: result.get<'float'>('veil'),
  }
}
const iceDepth = 0.15
const sheets = 6
/** Black lake ice. Fractures are real surfaces: the refracted view ray is searched for sign changes of two crack fields, so every fissure hangs into the depth as a curtain. Between them float stacks of frozen methane. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.5)
    this.name = knotData.id
    const p = positionGeometry
    const {along, around, bend, facing, lift, metric, normal, ray} = tubeFrame()
    const {near, intimate} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.6).max(0.00002).toVar()
    const slant = ray(1.31).toVar()
    const inward = lift(slant).add(normal).negate().toVar()
    // Water below, brightest where the ice is looked straight through
    const depthTone = mx_noise_float(p.add(inward.mul(0.13)).mul(4.5)).mul(0.5).add(0.5)
    let ice: Node<'vec3'> = mix(color(hsl.integer(252, 98, 9)), color(hsl.integer(215, 100, 34)), depthTone.mul(0.75).add(facing.mul(0.25)).pow(1.7)).mul(0.75)
    const absorb = (depth: number) => vec3(Math.exp(-depth * 13), Math.exp(-depth * 4.2), Math.exp(-depth * 2.4))
    // Gas, from the oldest sheet to the youngest
    for (let index = sheets - 1;index >= 0;index--) {
      const depth = 0.012 + index * 0.0175
      const {alpha, light} = bubbleSheet(metric.sub(slant.mul(depth)), index, footprint)
      const frost = absorb(depth).mul(color(hsl.integer(215, 45, 95))).mul(light)
      ice = mix(ice.mul(alpha.mul(0.2).oneMinus()), frost, alpha.mul(0.9 - index * 0.06))
    }
    // The song of the ice: tension that runs along the fissures, more often in company
    const phase = p.dot(vec3(2.9, -4.1, 3.3)).sub(time.mul(1.35))
    const song = phase.sin().mul(0.5).add(0.5).pow(14).mul(near.mul(0.85).add(0.15)).toVar()
    const {curtain, veil} = fractures(p, inward, iceDepth, song)
    ice = ice.mul(veil).add(curtain)
    // Where a fracture meets the air it leaves a bright healed line.
    const outcrop = (field: Node<'float'>, width: number) => {
      const distance = field.abs().mul(footprint).div(field.fwidth().max(0.00001))
      return distance.smoothstep(width, footprint.add(width)).oneMinus().mul(float(width * 2).div(footprint).min(1))
    }
    const healed = outcrop(crackA(p), 0.0011).max(outcrop(crackB(p), 0.0008)).toVar()
    // Hoarfrost and wind-blown snow lie in drifts on the polished surface.
    const driftField = mx_fractal_noise_float(p.mul(vec3(5, 8, 5)).add(4), 4, 2.2, 0.55)
    const crystals = mx_noise_float(p.mul(170)).mul(0.5).add(0.5)
    const snow = driftField.add(crystals.sub(0.5).mul(0.22)).smoothstep(0.34, 0.56).toVar()
    const scratches = mx_noise_float(p.mul(vec3(9, 130, 17))).abs().smoothstep(0.004, 0.03).oneMinus().mul(0.12).mul(near)
    ice = mix(ice.add(color(hsl.integer(205, 50, 95)).mul(healed.mul(song.mul(1.6).add(0.5)).add(scratches))), color(hsl.integer(225, 40, 96)).mul(crystals.mul(0.25).add(0.7)), snow.mul(0.86)).toVar()
    this.colorNode = mix(ice.mul(0.1), color(hsl.integer(230, 35, 94)), snow.mul(0.8))
    this.metalness = 0
    this.ior = 1.31
    this.roughnessNode = mix(float(0.035).add(healed.mul(0.25)).add(scratches), float(0.72), snow)
    const buckle = mx_noise_vec3(p.mul(6)).mul(0.05).add(mx_noise_vec3(p.mul(21)).mul(0.022))
    const grain = mx_noise_vec3(p.mul(150)).mul(0.5).mul(snow)
    const slopes = buckle.add(grain)
    const surfaceNormal = bend(vec2(slopes.dot(along), slopes.dot(around))).toVar()
    this.normalNode = surfaceNormal
    // Snow crystals catch single points of light, which wander as you do.
    const sparkleNormal = bend(mx_noise_vec3(p.mul(240)).xy.mul(1.1))
    const sparkle = glints(sparkleNormal, 260).mul(snow.mul(0.9).add(healed.mul(0.4))).mul(intimate.mul(0.7).add(0.5))
    this.emissiveNode = ice.mul(snow.mul(0.72).oneMinus()).mul(0.82)
      .add(color(hsl.integer(205, 60, 97)).mul(sparkle).mul(1.6))
      .add(color(hsl.integer(190, 100, 72)).mul(facing.oneMinus().pow(3)).mul(snow.oneMinus()).mul(0.16))
  }
}
