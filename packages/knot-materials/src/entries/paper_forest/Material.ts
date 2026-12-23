import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_noise_vec3, positionGeometry, select, time, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

/** Two landscapes run around the tube, each with its own ground and sky. */
const scenes = 2
const sceneHeight = knotCircumference / scenes
/** Whole cycles along the knot keep every horizon closed. */
const cycle = (x: Node<'float'>, count: number, phase: Node<'float'> | number) => x.mul(TAU * count / knotLength).add(phase).sin()
function scatter(x: Node<'float'>, count: number, scene: Node<'float'>, seed: number) {
  const width = knotLength / count
  const field = x.div(width)
  const random = cellNoiseVec3(vec3(field.floor().mod(count).add(0.5), scene.add(0.5), seed + 0.5))
  return {
    local: field.fract().sub(0.5).mul(width),
    random,
    width,
  }
}
function hills(x: Node<'float'>, scene: Node<'float'>, base: number, swing: number, count: number) {
  const phase = scene.mul(2.4).add(count)
  return cycle(x, count, phase).mul(0.6).add(cycle(x, count * 2 + 3, phase.mul(1.7)).mul(0.4)).mul(swing).add(base)
}
/** Fir trees with drooping tiers. All cutouts return a signed distance in metric units, negative on paper. */
function firs(x: Node<'float'>, y: Node<'float'>, scene: Node<'float'>, ground: Node<'float'>, {count, height, seed}: {
  count: number
  height: number
  seed: number
}) {
  const {local, random, width} = scatter(x, count, scene, seed)
  const tall = random.x.mul(0.5).add(0.5).mul(height).mul(random.z.step(0.16))
  const t = y.sub(ground).div(tall.max(0.001))
  const offset = local.sub(random.y.sub(0.5).mul(width * 0.3))
  const tiers = t.mul(6.5).fract()
  const reach = t.oneMinus().max(0).mul(0.75).add(0.03).mul(tiers.mul(-0.52).add(1)).mul(tall).mul(0.31)
  const crown = offset.abs().sub(reach.min(width * 0.36)).mul(0.62)
  const trunk = offset.abs().sub(0.0022)
  return select(t.lessThan(0.1), trunk, crown).max(y.sub(ground.add(tall)))
}
function mountains(x: Node<'float'>, scene: Node<'float'>, base: number, swing: number, count: number) {
  const fold = (cycles: number, phase: number) => x.mul(cycles / knotLength).add(scene.mul(0.37)).add(phase).fract().sub(0.5).abs().mul(2)
  return fold(count, 0.1).mul(0.6).add(fold(count * 2 + 1, 0.63).mul(0.27)).add(fold(count * 7 + 2, 0.3).mul(0.1)).add(fold(count * 17, 0.8).mul(0.035)).mul(swing).add(base)
}
/** Grass below and hanging leaves above. This sheet spans the border between both landscapes. */
function frame(x: Node<'float'>, y: Node<'float'>, scene: Node<'float'>) {
  let distance: Node<'float'> = y.sub(hills(x, scene, 0.026, 0.01, 9))
  for (const [count, seed] of [[330, 1], [263, 2]]) {
    const {local, random, width} = scatter(x, count, scene, seed)
    const t = y.div(random.x.mul(0.05).add(0.035)).clamp(0, 1)
    const blade = local.sub(random.y.sub(0.5).mul(width).mul(t).mul(t).mul(1.1)).abs().sub(t.oneMinus().mul(0.0042)).mul(0.8)
    distance = distance.min(blade.max(t.sub(0.999)))
  }
  const top = float(sceneHeight).sub(y)
  distance = distance.min(top.sub(x.mul(Math.PI * 62 / knotLength).sin().abs().mul(0.013).add(0.017)))
  // Willow twigs
  const {local, random} = scatter(x, 58, scene, 5)
  const twigLength = random.x.mul(0.1).add(0.035)
  const bow = local.sub(random.y.sub(0.5).mul(0.05)).sub(top.mul(15).add(random.z.mul(6)).sin().mul(0.006))
  const along = top.div(0.0135)
  const leaf = vec2(bow.abs().sub(0.0062), along.fract().sub(0.5).mul(0.0135)).div(vec2(0.0062, 0.0052)).length().sub(1).mul(0.005)
  distance = distance.min(bow.abs().sub(0.0011).min(leaf).max(top.sub(twigLength)))
  return distance
}
const segment = (q: Node<'vec2'>, a: readonly [number, number], b: readonly [number, number], radius: number) => {
  const span = [b[0] - a[0], b[1] - a[1]] as const
  const from = q.sub(vec2(...a))
  const t = from.dot(vec2(...span)).div(span[0] ** 2 + span[1] ** 2).clamp()
  return from.sub(vec2(...span).mul(t)).length().sub(radius)
}
type Tint = readonly [number, number, number]
/** A deer grazing at `alert` 0 and listening at 1. */
function deer(x: Node<'float'>, y: Node<'float'>, scene: Node<'float'>, ground: Node<'float'>, alert: Node<'float'>) {
  const {local, random} = scatter(x, 17, scene, 9)
  const size = random.x.mul(0.022).add(0.072)
  const direction = random.y.step(0.5).mul(2).sub(1)
  const q = vec2(local.sub(random.z.sub(0.5).mul(0.2)).mul(direction), y.sub(ground).add(0.003)).div(size).toVar()
  const limbs = ([[[-0.26, 0.45], [-0.3, 0], 0.022], [[-0.19, 0.45], [-0.15, 0], 0.02], [[0.17, 0.45], [0.18, 0], 0.02], [[0.24, 0.48], [0.29, 0], 0.022], [[-0.33, 0.6], [-0.4, 0.5], 0.025]] as const).map(([a, b, radius]) => segment(q, a, b, radius))
  const body = segment(q, [-0.24, 0.54], [0.2, 0.56], 0.125)
  // The neck swings around the shoulder.
  const lowered = alert.oneMinus().mul(random.x.mul(0.5).add(1.35))
  const pivot = vec2(0.22, 0.58)
  const arm = q.sub(pivot)
  const head = vec2(arm.x.mul(lowered.cos()).sub(arm.y.mul(lowered.sin())), arm.x.mul(lowered.sin()).add(arm.y.mul(lowered.cos()))).add(pivot).toVar()
  const upper = ([[[0.2, 0.58], [0.36, 0.86], 0.062], [[0.36, 0.88], [0.51, 0.82], 0.043], [[0.34, 0.92], [0.25, 0.97], 0.02], [[0.35, 0.9], [0.27, 1.1], 0.013], [[0.27, 1.1], [0.35, 1.26], 0.011], [[0.29, 1.05], [0.17, 1.17], 0.011], [[0.37, 0.9], [0.47, 1.08], 0.013], [[0.47, 1.08], [0.44, 1.25], 0.011], [[0.44, 1.04], [0.56, 1.14], 0.011]] as const).map(([a, b, radius]) => segment(head, a, b, radius))
  return [...limbs, ...upper].reduce<Node<'float'>>((nearest, part) => nearest.min(part), body).mul(size).add(random.z.step(0.42).oneMinus())
}
// From the nearest sheet to the sky, once at dusk and once under a winter moon
const dusk: ReadonlyArray<Tint> = [[300, 75, 11], [325, 75, 20], [350, 78, 32], [12, 82, 45], [32, 92, 59], [52, 96, 72]]
const winter: ReadonlyArray<Tint> = [[262, 85, 10], [252, 85, 20], [238, 80, 31], [222, 78, 45], [205, 72, 60], [190, 66, 75]]
/** A shadow box of cut paper with a light inside. Six sheets hang at different depths behind each other and shift with every step, all matte, all lit from behind. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.55)
    this.name = knotData.id
    const p = positionGeometry
    const {along, around, bend, facing, lift, metric, ray} = tubeFrame()
    const {near, intimate} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.6).max(0.00002).toVar()
    const slant = ray(1.12).toVar()
    const cover = (distance: Node<'float'>) => distance.smoothstep(footprint.negate(), footprint).oneMinus()
    const alert = near.smoothstep(0.35, 0.7).toVar()
    /** Coordinates on the sheet at a depth. The scene index follows the sheet, so landscapes never tear. */
    const sheet = (depth: number) => {
      const q = metric.sub(slant.mul(depth))
      const row = q.y.div(sceneHeight)
      return {
        scene: row.floor().mod(scenes).toVar(),
        x: q.x.toVar(),
        y: row.fract().mul(sceneHeight).toVar(),
      }
    }
    const candle = mx_noise_float(vec3(time.mul(1.7), p.x.mul(1.5), p.y.mul(1.5))).mul(0.13).add(0.95).toVar()
    // Sky with its moon, thin clouds and pinpricked stars
    const sky = sheet(0.098)
    const skyPosition = vec2(sky.x.div(knotLength / 8).add(sky.scene.mul(0.5)).fract().sub(0.5).mul(knotLength / 8), sky.y.sub(0.272)).toVar()
    const moonDistance = skyPosition.length()
    const moon = cover(moonDistance.sub(0.05))
    const halo = moonDistance.div(0.15).pow2().negate().exp()
    const altitude = sky.y.div(sceneHeight)
    const skyColor = mix(mix(color(hsl.integer(72, 100, 86)), color(hsl.integer(20, 90, 60)), altitude.smoothstep(0.45, 1)), mix(color(hsl.integer(195, 75, 84)), color(hsl.integer(265, 90, 34)), altitude.smoothstep(0.4, 0.95)), sky.scene)
    const starSize = knotLength / 342
    const starCell = vec2(sky.x, sky.y).div(starSize)
    const starRandom = cellNoiseVec3(vec3(wrapCell(starCell.floor(), vec2(342, 342)).add(0.5), sky.scene.add(3.5)))
    const pinprick = cover(starCell.fract().sub(starRandom.xy.mul(0.6).add(0.2)).length().sub(0.055).mul(starSize)).mul(starRandom.z.step(0.72)).mul(altitude.smoothstep(0.55, 0.75)).mul(time.mul(starRandom.x.mul(2).add(0.8)).add(starRandom.y.mul(TAU)).sin().mul(0.3).add(0.8))
    let picture: Node<'vec3'> = skyColor.mul(halo.mul(0.55).add(0.85)).add(color(hsl.integer(85, 90, 92)).mul(moon.mul(0.75).add(pinprick)))
    const clouds = sky.y.sub(0.235).sub(sky.x.mul(TAU * 13 / knotLength).add(time.mul(0.05)).sin().mul(0.02)).abs().sub(sky.x.mul(TAU * 31 / knotLength).sub(time.mul(0.07)).sin().max(0).mul(0.011))
    picture = mix(picture, picture.mul(1.16).add(0.03), cover(clouds).mul(0.7))
    const cuts = [(q: ReturnType<typeof sheet>) => frame(q.x, q.y, q.scene), (q: ReturnType<typeof sheet>) => {
      const ground = hills(q.x, q.scene, 0.054, 0.017, 6).toVar()
      return q.y.sub(ground).min(firs(q.x, q.y, q.scene, ground, {
        count: 31,
        height: 0.25,
        seed: 11,
      })).min(deer(q.x, q.y, q.scene, ground, alert))
    }, (q: ReturnType<typeof sheet>) => {
      const ground = hills(q.x, q.scene, 0.083, 0.018, 8).toVar()
      return q.y.sub(ground).min(firs(q.x, q.y, q.scene, ground, {
        count: 53,
        height: 0.19,
        seed: 12,
      }))
    }, (q: ReturnType<typeof sheet>) => {
      const ground = hills(q.x, q.scene, 0.12, 0.02, 7).toVar()
      return q.y.sub(ground).min(firs(q.x, q.y, q.scene, ground, {
        count: 97,
        height: 0.105,
        seed: 13,
      }))
    }, (q: ReturnType<typeof sheet>) => q.y.sub(mountains(q.x, q.scene, 0.135, 0.1, 13)).mul(0.6), (q: ReturnType<typeof sheet>) => q.y.sub(mountains(q.x, q.scene, 0.165, 0.145, 8)).mul(0.6)]
    const depths = [0.002, 0.018, 0.034, 0.05, 0.066, 0.082]
    // Fireflies drift between the sheets and gather for visitors.
    const fireflies = (depth: number, seed: number) => {
      const grid = vec2(64, 7)
      const cellSize = vec2(knotLength / 64, knotCircumference / 7)
      const cell = metric.sub(slant.mul(depth)).div(cellSize)
      const random = cellNoiseVec3(vec3(wrapCell(cell.floor(), grid).add(0.5), seed + 0.5))
      const orbit = vec2(time.mul(random.x.mul(0.7).add(0.4)).add(random.y.mul(TAU)).sin(), time.mul(random.y.mul(0.6).add(0.5)).add(random.z.mul(TAU)).cos()).mul(0.02)
      const distance = cell.fract().sub(0.5).mul(cellSize).sub(random.xy.sub(0.5).mul(0.03)).sub(orbit).length()
      const pulse = time.mul(random.z.mul(1.1).add(0.7)).add(random.x.mul(TAU)).sin().mul(0.5).add(0.5).pow(2)
      const awake = random.z.step(near.mul(-0.4).add(0.86))
      return distance.div(footprint.max(0.0021)).pow2().negate().exp().mul(1.5).add(distance.div(0.0095).pow2().negate().exp().mul(0.34)).mul(pulse).mul(awake)
    }
    let edges: Node<'float'> = float(0)
    let glow: Node<'float'> = float(0)
    for (let index = cuts.length - 1;index >= 0;index--) {
      const q = sheet(depths[index])
      const distance = cuts[index](q).toVar()
      const mask = cover(distance).toVar()
      const tint = mix(color(hsl.integer(...dusk[index])), color(hsl.integer(...winter[index])), q.scene)
      // Paper glows where it is lit from behind and fades toward its foot.
      const translucent = q.y.div(sceneHeight).smoothstep(0, 0.6).mul(0.55).add(0.75)
      const fiber = mx_noise_float(p.sub(lift(slant).mul(depths[index])).mul(vec3(210, 330, 210)).add(index * 5)).mul(0.09).add(1)
      const cut = distance.negate().smoothstep(0.0003, 0.0026).oneMinus().mul(mask).toVar()
      // Each sheet shades the one behind it.
      picture = picture.mul(distance.max(0).div(0.013).negate().exp().mul(0.5).oneMinus())
      picture = mix(picture, tint.mul(translucent).mul(fiber).add(tint.add(0.07).mul(cut).mul(0.75)), mask)
      edges = mix(edges, cut, mask)
      glow = glow.mul(mask.oneMinus())
      if (index === 1 || index === 3) {
        glow = glow.add(fireflies(depths[index] - 0.008, index))
      }
    }
    picture = picture.toVar()
    this.colorNode = picture.mul(0.62)
    this.metalness = 0
    this.roughness = 0.88
    this.specularIntensity = 0.35
    const pulp = mx_noise_vec3(p.mul(95)).mul(0.11).add(mx_noise_vec3(p.mul(260)).mul(0.13).mul(intimate))
    this.normalNode = bend(vec2(pulp.dot(along), pulp.dot(around)))
    this.sheen = 0.25
    this.sheenRoughness = 0.7
    this.sheenColor.set(hsl.integer(60, 60, 85))
    this.emissiveNode = picture.mul(candle).mul(facing.mul(0.22).add(0.42)).add(color(hsl.integer(95, 100, 84)).mul(glow).mul(1.5)).add(picture.mul(edges).mul(0.2))
  }
}
