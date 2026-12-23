import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, Fn, If, mix, mx_noise_vec3, negateOnBackSide, positionGeometry, struct, time, transformNormalToView, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {glints} from '../../lib/glints.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

// Both counts divide by three, which gives each cell of a 3×3 neighborhood its own place in the painting order.
const grid = vec2(54, 6)
const cellSize = vec2(knotLength / 54, knotCircumference / 6)
const Swarm = struct({
  pigment: 'vec3',
  light: 'vec3',
  normal: 'vec3',
  scales: 'float',
}, 'Swarm')
type Member = <Type extends 'float' | 'vec3'>(name: string) => Node<Type>
/** Outline of one half: a swept forewing over a round hindwing, as polar radius over the angle from the wing root. */
function wingReach(angle: Node<'float'>) {
  const lobe = (center: number, spread: number, size: number, fullness: number) => angle.sub(center).mul(spread).clamp(-1.5, 1.5).cos().max(0.0001).pow(fullness).mul(size)
  const fore = lobe(0.66, 1.42, 1, 0.62)
  const hind = lobe(-0.68, 1.3, 0.76, 0.5)
  return fore.max(hind).add(angle.mul(23).cos().mul(0.012))
}
const swarm = Fn(([metric, slope, footprint, near]: [Node<'vec2'>, Node<'vec2'>, Node<'float'>, Node<'float'>]) => {
  const base = metric.div(cellSize).floor().toVar()
  const pigment = color(hsl.integer(285, 45, 4)).mul(1).toVar()
  const light = vec3(0).toVar()
  const normal = vec3(0, 0, 1).toVar()
  const scales = float(0).toVar()
  for (let order = 0;order < 9;order++) {
    const rank = vec2(order % 3, Math.floor(order / 3))
    const cell = base.add(rank.sub(base.mod(3)).add(4).mod(3).sub(1)).toVar()
    const id = wrapCell(cell, grid)
    const random = cellNoiseVec3(vec3(id.add(0.5), 4.5)).toVar()
    const nature = cellNoiseVec3(vec3(id.add(0.5), 14.5)).toVar()
    const center = cell.add(0.5).add(random.xy.sub(0.5).mul(0.5)).mul(cellSize)
    const heading = random.z.mul(TAU).add(time.mul(nature.x.mul(2).add(0.6)).add(nature.y.mul(TAU)).sin().mul(0.06))
    const cosine = heading.cos().toVar()
    const sine = heading.sin().toVar()
    const turn = (v: Node<'vec2'>) => vec2(v.x.mul(cosine).add(v.y.mul(sine)), v.y.mul(cosine).sub(v.x.mul(sine)))
    const local = turn(metric.sub(center)).toVar()
    const size = nature.z.mul(0.026).add(0.088).toVar()
    If(local.length().lessThan(size.mul(1.55)), () => {
      const lean = turn(slope).toVar()
      // A lazy beat, stirred by waves that run through the crowd and by anyone who comes near
      const beat = time.mul(nature.x.mul(1.1).add(0.9)).add(random.x.mul(TAU)).sin().mul(0.5).add(0.5)
      const wave = center.x.mul(TAU * 5 / knotLength).sub(time.mul(0.9)).sin().mul(0.5).add(0.5).pow(4)
      const flutter = time.mul(nature.y.mul(5).add(7)).add(random.y.mul(TAU)).sin().mul(0.5).add(0.5).mul(nature.x.step(0.66)).mul(near)
      const angle = beat.mul(0.34).add(wave.mul(0.26)).add(flutter.mul(0.3)).add(0.03).min(0.72)
      const rise = angle.sin().toVar()
      const run = angle.cos().toVar()
      // Both wings are planes hinged at the body. Solving for the view ray gives true foreshortening and parallax.
      const drop = size.mul(rise).mul(0.8).add(0.002)
      const across = local.x.sub(lean.x.mul(drop)).toVar()
      const side = across.lessThan(0).select(float(-1), float(1)).toVar()
      const s = across.abs().div(run.sub(side.mul(lean.x).mul(rise)).max(0.15)).toVar()
      const t = local.y.sub(lean.y.mul(drop.sub(s.mul(rise)))).toVar()
      const radius = vec2(s, t).length().div(size).toVar()
      const direction = atan(t, s.add(0.00001)).toVar()
      const reach = wingReach(direction).toVar()
      const distance = radius.sub(reach).mul(size).mul(0.8).toVar()
      const wing = distance.smoothstep(footprint.negate(), footprint).oneMinus().toVar()
      const shade = distance.sub(0.001).max(0).div(0.011).negate().exp().mul(0.62).oneMinus()
      pigment.mulAssign(shade)
      light.mulAssign(shade)
      const inner = radius.div(reach).toVar()
      const wingNormal = vec3(side.mul(rise).negate(), 0, run).toVar()
      const facing = wingNormal.dot(vec3(lean, 1).normalize()).clamp().toVar()
      // Structural color: no pigment, only the viewing angle
      const morpho = mix(mix(color(hsl.integer(300, 100, 38)), color(hsl.integer(262, 100, 56)), facing.smoothstep(0.42, 0.74)), color(hsl.integer(222, 100, 74)), facing.smoothstep(0.76, 1))
      const emerald = mix(mix(color(hsl.integer(235, 100, 42)), color(hsl.integer(165, 100, 58)), facing.smoothstep(0.45, 0.78)), color(hsl.integer(130, 100, 80)), facing.smoothstep(0.8, 1))
      const ember = mix(mix(color(hsl.integer(350, 100, 46)), color(hsl.integer(38, 100, 60)), facing.smoothstep(0.45, 0.78)), color(hsl.integer(82, 100, 80)), facing.smoothstep(0.8, 1))
      const structural = mix(mix(morpho, emerald, nature.y.step(0.74)), ember, nature.y.step(0.88))
      // Dark margin with pale spots, and veins that fan out from the root
      const margin = inner.smoothstep(0.7, 0.84).add(direction.sub(0.95).div(0.2).pow2().negate().exp().mul(inner.smoothstep(0.35, 0.75)).mul(0.6)).clamp()
      const spotAngle = direction.mul(5.2)
      const spots = vec2(spotAngle.fract().sub(0.5).mul(reach).div(5.2), inner.sub(0.9).mul(reach)).length().mul(size).sub(0.0017).smoothstep(footprint.negate(), footprint).oneMinus()
      const veinDistance = direction.mul(4.3).add(0.15).fract().sub(0.5).abs().mul(s.length().max(radius.mul(size))).div(4.3)
      const veins = veinDistance.smoothstep(0.0003, footprint.add(0.0007)).oneMinus().mul(inner.smoothstep(0.15, 0.4))
      const dusting = cellNoiseVec3(vec3(vec2(s, t).mul(520), id.x)).x.mul(0.3).add(0.85)
      const root = inner.smoothstep(0.02, 0.42).mul(0.6).add(0.4)
      const color3 = structural.mul(root).mul(dusting).mul(margin.mul(0.97).oneMinus()).mul(veins.mul(0.62).oneMinus())
      pigment.assign(mix(pigment, color3.mul(0.35).add(vec3(0.92, 0.95, 1).mul(spots).mul(0.8)).add(0.004), wing))
      light.assign(mix(light, color3.mul(facing.pow(2.2).mul(0.85).add(0.12)).add(vec3(0.7, 0.8, 1).mul(spots).mul(0.18)), wing))
      const lifted = vec3(wingNormal.x.mul(cosine), wingNormal.x.mul(sine), wingNormal.z)
      normal.assign(mix(normal, lifted, wing))
      scales.assign(mix(scales, margin.oneMinus(), wing))
      // Body and antennae
      const bodyLocal = vec2(across, local.y.sub(lean.y.mul(drop))).div(size).toVar()
      const girth = bodyLocal.y.add(0.05).div(0.4).pow2().oneMinus().max(0).sqrt().mul(0.05)
      const body = bodyLocal.x.abs().sub(girth).mul(size).smoothstep(footprint.negate(), footprint).oneMinus().mul(girth.step(0.001))
      const feeler = bodyLocal.x.abs().sub(bodyLocal.y.sub(0.3).mul(0.55)).abs().sub(0.008).mul(size).max(bodyLocal.y.sub(0.66).mul(size)).max(float(0.32).sub(bodyLocal.y).mul(size)).smoothstep(footprint.negate(), footprint).oneMinus()
      const solid = body.max(feeler).toVar()
      const fur = bodyLocal.x.abs().div(girth.max(0.01)).clamp().oneMinus()
      pigment.assign(mix(pigment, color(hsl.integer(275, 25, 20)).mul(fur.mul(0.8).add(0.2)), solid))
      light.mulAssign(solid.oneMinus())
      scales.mulAssign(solid.oneMinus())
      normal.assign(mix(normal, vec3(0, 0, 1), solid))
    })
  }
  return Swarm(pigment, light, normal, scales)
})
function butterflies(metric: Node<'vec2'>, slope: Node<'vec2'>, footprint: Node<'float'>, near: Node<'float'>) {
  const result = (swarm(metric, slope, footprint, near) as unknown as {toVar: () => {get: Member}}).toVar()
  return {
    light: result.get<'vec3'>('light'),
    normal: result.get<'vec3'>('normal'),
    pigment: result.get<'vec3'>('pigment'),
    scales: result.get<'float'>('scales'),
  }
}
/** A resting swarm. Each butterfly beats two hinged wings that are intersected with the view ray, and its color exists only as an angle between wing and viewer. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.8)
    this.name = knotData.id
    const p = positionGeometry
    const {along, around, facing, metric, normal, slant} = tubeFrame()
    const {near} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.6).max(0.00002)
    const slope = slant.div(facing.max(0.3))
    const bounded = slope.div(slope.length().max(1))
    const {light, normal: wing, pigment, scales} = butterflies(metric, bounded, footprint, near)
    // Scales lie like shingles and tilt every glint a little differently.
    const shingle = mx_noise_vec3(p.mul(230)).mul(0.16).mul(scales)
    const local = along.mul(wing.x.add(shingle.x)).add(around.mul(wing.y.add(shingle.y))).add(normal.mul(wing.z)).normalize()
    const viewNormal = negateOnBackSide(transformNormalToView(local)).toVar()
    this.normalNode = viewNormal
    this.colorNode = pigment
    this.metalnessNode = scales.mul(0.55)
    this.roughnessNode = mix(float(0.6), float(0.3), scales)
    this.anisotropyNode = vec2(0.45, 0).mul(scales)
    this.sheen = 0.3
    this.sheenRoughness = 0.4
    this.sheenColor.set(hsl.integer(265, 80, 60))
    const flash = glints(viewNormal, 34)
    this.emissiveNode = light.mul(flash.mul(0.9).add(0.72)).add(color(hsl.integer(215, 60, 95)).mul(glints(viewNormal, 240)).mul(scales).mul(0.28))
  }
}
