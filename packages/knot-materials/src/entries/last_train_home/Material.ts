import type {Node, Texture} from 'three/webgpu'

import {float, Fn, mix, modelWorldMatrix, mx_noise_float, positionGeometry, time, vec2, vec3, vec4} from 'three/tsl'

import {cellHash} from '../../candidates/claude_opus/lib/cellHash.ts'
import {knotChart, reliefNormal} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {knotCircumference} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import knotData from './data.ts'

/** One row of lights that passes by. Out of focus they swell into bokeh discs with a brighter rim. */
const lights = (azimuth: Node<'float'>, height: Node<'float'>, blur: Node<'float'>, options: {
  columns: number
  rows: number
  seed: number
  speed: number
}) => {
  const {columns, rows, seed, speed} = options
  const position = vec2(azimuth.div(TAU).mul(columns).add(time.mul(speed)), height.mul(rows))
  const cell = position.floor()
  const period = vec2(columns, 64)
  const hash = cellHash(cell, period, seed)
  const hash2 = cellHash(cell, period, seed + 5)
  const radius = blur.mul(hash.z.mul(0.12).add(0.24)).add(0.055)
  const center = hash.xy.sub(0.5).mul(float(1).sub(radius.mul(2.1))).add(0.5)
  const distance = position.fract().sub(center).length()
  const edge = blur.mul(0.05).add(0.03)
  const disc = distance.smoothstep(radius.sub(edge), radius.add(edge)).oneMinus()
  const rim = distance.div(radius).pow(5).mul(0.7).add(0.55)
  const energy = float(0.055).div(radius).pow(1.05).mul(4.2)
  const neon = mix(mix(pigment(355, 100, 58), pigment(205, 100, 68), hash2.x.step(0.2)), mix(pigment(64, 100, 74), pigment(258, 100, 60), hash2.y.step(0.62)), hash2.x.step(0.48))
  const twinkle = time.mul(hash2.z.mul(3).add(1)).add(hash.x.mul(40)).sin().mul(0.12).add(0.95)
  return neon.mul(disc).mul(rim).mul(energy).mul(twinkle).mul(hash2.z.step(0.3))
}
/** The night city behind the window by world direction. `blur` 1 is far out of focus, 0 is sharp. */
const city = Fn(([direction, blur]: [Node<'vec3'>, Node<'float'>]) => {
  const azimuth = direction.x.atan(direction.z)
  const height = direction.y.clamp(-0.96, 0.96)
  // Below the horizon the wet street mirrors everything, smeared into vertical streaks.
  const mirrored = height.abs().mul(height.lessThan(0).select(float(0.55), float(1)))
  const skyline = mix(pigment(276, 90, 24), pigment(262, 90, 6), height.abs().smoothstep(0, 0.7))
  const glow = height.mul(4.2).pow(2).negate().exp()
  let scene: Node<'vec3'> = skyline.mul(0.6).add(pigment(330, 90, 44).mul(glow).mul(0.13))
  scene = scene.add(lights(azimuth, mirrored, blur, {
    columns: 34,
    rows: 5.4,
    seed: 1,
    speed: 0.55,
  }).mul(1.05))
  scene = scene.add(lights(azimuth.add(0.4), mirrored.add(0.07), blur, {
    columns: 58,
    rows: 9,
    seed: 21,
    speed: 0.33,
  }).mul(0.8))
  // Street lamps whip past in the foreground.
  const lampPosition = azimuth.div(TAU).mul(16).add(time.mul(0.95))
  const lampOffset = vec2(lampPosition.fract().sub(0.5).mul(0.39), height.sub(0.24))
  const lampRadius = blur.mul(0.062).add(0.012)
  const lamp = lampOffset.length().smoothstep(lampRadius.mul(0.82), lampRadius.mul(1.1)).oneMinus()
  scene = scene.add(pigment(64, 100, 74).mul(lamp).mul(blur.mul(-2.4).add(3.6)))
  return scene.mul(height.lessThan(0).select(float(0.7), float(1))).max(vec3(0))
}).setLayout({
  name: 'nightCity',
  type: 'vec3',
  inputs: [{
    type: 'vec3',
    name: 'direction',
  }, {
    type: 'float',
    name: 'blur',
  }],
})
const knotLength = 7.177
/** Cells of a square lattice that closes around the tube. */
const lattice = (around: number) => vec2(Math.round(knotLength / knotCircumference * around), around)
/** Resting drops of one size class. Slopes in `xy`, coverage in `z`. */
const restingDrops = Fn(([chart, count, seed, softness]: [Node<'vec2'>, Node<'vec2'>, Node<'float'>, Node<'float'>]) => {
  const position = chart.mul(count)
  const cell = position.floor()
  const hash = cellHash(cell, count, seed)
  const life = time.mul(hash.y.mul(0.05).add(0.04)).add(hash.z).fract()
  const radius = hash.x.mul(0.2).add(0.15).mul(life.smoothstep(0, 0.12)).mul(life.smoothstep(1, 0.9))
  const wobble = hash.yz.mul(0.24).add(0.38)
  const point = position.fract().sub(wobble)
  const lumpy = point.y.atan(point.x.add(1e-5)).mul(3).add(hash.x.mul(TAU)).sin().mul(0.07).add(1)
  const distance = point.length().div(radius.mul(lumpy).max(0.001))
  const mask = distance.smoothstep(float(1).sub(softness.div(radius.max(0.05))).max(0.2), 1).oneMinus().mul(hash.z.step(0.28))
  return vec3(point.div(radius.max(0.001)).mul(distance.mul(distance).mul(0.55).add(0.45)), mask)
}).setLayout({
  name: 'restingDrops',
  type: 'vec3',
  inputs: [{
    type: 'vec2',
    name: 'chart',
  }, {
    type: 'vec2',
    name: 'count',
  }, {
    type: 'float',
    name: 'seed',
  }, {
    type: 'float',
    name: 'softness',
  }],
})
/** Drops that the airstream drags along the window. Slopes in `xy`, coverage in `z`, and the wiped trail behind them in `w`. */
const streakingDrops = Fn(([chart, count, seed, softness]: [Node<'vec2'>, Node<'vec2'>, Node<'float'>, Node<'float'>]) => {
  const lane = chart.y.mul(count.y)
  const laneIndex = lane.floor()
  const laneHash = cellHash(vec2(0, laneIndex), count, seed)
  const drift = chart.x.mul(count.x).add(laneHash.x.mul(7))
  const cell = vec2(drift.floor(), laneIndex)
  const hash = cellHash(cell, count, seed.add(3))
  // Surface tension holds each drop until it is heavy enough, then it darts ahead.
  const clock = time.mul(hash.x.mul(0.12).add(0.17)).add(hash.y).fract()
  const dash = clock.smoothstep(0.12, 0.88).mul(0.82).add(clock.mul(TAU * 3).sin().mul(0.022)).add(0.08)
  const alive = clock.smoothstep(0, 0.08).mul(clock.smoothstep(1, 0.93)).mul(hash.z.step(0.22))
  const x = drift.fract()
  const meander = x.mul(19).add(hash.y.mul(40)).sin().mul(0.09).add(x.mul(47).add(hash.z.mul(20)).sin().mul(0.025)).add(hash.z.sub(0.5).mul(0.34))
  const y = lane.fract().sub(0.5).sub(meander)
  const aspect = 4
  const radius = hash.x.mul(0.055).add(0.115)
  const point = vec2(x.sub(dash).mul(aspect), y)
  const teardrop = point.x.lessThan(0).select(float(0.62), float(1.05))
  const shaped = vec2(point.x.mul(teardrop), point.y).div(radius)
  const distance = shaped.length()
  const head = distance.smoothstep(float(1).sub(softness.div(radius)).max(0.2), 1).oneMinus().mul(alive)
  const behind = dash.sub(x)
  const trailWidth = behind.mul(-0.8).add(1).clamp(0, 1).mul(radius).mul(0.72)
  const trail = y.abs().smoothstep(trailWidth.mul(0.55), trailWidth).oneMinus().mul(behind.smoothstep(0, 0.02)).mul(behind.smoothstep(0.85, 0.35)).mul(alive)
  // Beads left behind in the trail shrink as they dry.
  const beadCell = x.mul(26).floor()
  const beadPoint = vec2(x.mul(26).fract().sub(0.5).mul(aspect / 26), y)
  const beadRadius = behind.mul(-1.1).add(0.95).clamp(0, 1).mul(beadCell.mul(12.9).add(hash.x.mul(50)).sin().mul(0.5).add(0.5)).mul(0.055)
  const beadDistance = beadPoint.length().div(beadRadius.max(0.004))
  const bead = beadDistance.smoothstep(0.75, 1).oneMinus().mul(trail).mul(beadRadius.step(0.012))
  const slope = shaped.mul(distance.mul(0.5).add(0.5)).mul(head).add(beadPoint.div(beadRadius.max(0.004)).mul(bead))
  return vec4(slope, head.max(bead), trail)
}).setLayout({
  name: 'streakingDrops',
  type: 'vec4',
  inputs: [{
    type: 'vec2',
    name: 'chart',
  }, {
    type: 'vec2',
    name: 'count',
  }, {
    type: 'float',
    name: 'seed',
  }, {
    type: 'float',
    name: 'softness',
  }],
})
/** Outline of a heart, one unit tall, as an approximate unsigned distance. */
const heart = (point: Node<'vec2'>) => {
  const x = point.x.abs()
  const y = point.y.add(0.42).sub(x.mul(float(1.15).sub(x)).max(0).sqrt().mul(0.72))
  return vec2(x, y).length().sub(0.5).abs()
}
/** Doodles someone drew with a fingertip: hearts, a smile and a sun. Returns 1 where the finger wiped the glass. */
const doodles = (chart: Node<'vec2'>, tilt: number) => {
  const count = vec2(14, 2)
  const position = chart.mul(count).add(vec2(0, chart.x.mul(14).floor().mul(0.5).fract()))
  const cell = position.floor()
  const hash = cellHash(cell, count, 60)
  const angle = hash.x.sub(0.5).mul(0.7).add(tilt)
  const raw = position.fract().sub(0.5).mul(hash.y.mul(1.1).add(3.1))
  const point = vec2(raw.x.mul(angle.cos()).add(raw.y.mul(angle.sin())), raw.y.mul(angle.cos()).sub(raw.x.mul(angle.sin())))
  const shaky = point.add(vec2(point.y.mul(9).sin(), point.x.mul(8).sin()).mul(0.018))
  const radius = shaky.length()
  const bearing = shaky.y.atan(shaky.x.add(1e-5))
  const mouth = radius.sub(0.36).abs().max(shaky.y.add(0.08))
  const eyes = vec2(shaky.x.abs().sub(0.2), shaky.y.sub(0.16)).length().sub(0.015)
  const smile = radius.sub(0.62).abs().min(mouth).min(eyes)
  const ray = bearing.mul(9 / TAU).fract().sub(0.5).abs().mul(TAU / 9).mul(radius)
  const sun = radius.sub(0.36).abs().min(ray.max(radius.sub(0.62).abs().sub(0.11)))
  const drawing = hash.z.lessThan(0.62).select(heart(shaky), hash.z.lessThan(0.82).select(smile, sun))
  return drawing.smoothstep(0.045, 0.075).oneMinus()
}
/** The window of a night train in the rain. The blurred city slides past behind condensation, while every drop is a small lens that holds a sharp and inverted copy of it. The breath of whoever leans in fogs the glass and brings back what somebody drew there with a fingertip. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.6)
    this.name = knotData.id
    const p = positionGeometry
    const knot = knotChart()
    const {chart, view, along, around, normal, facing, near, viewLocal, pixel} = knot
    const softness = (count: number) => pixel.mul(count / 0.817 * 1.6).add(0.02)
    const large = restingDrops(chart, lattice(9), float(2), softness(9))
    const medium = restingDrops(chart.add(vec2(0.0071, 0.043)), lattice(19), float(14), softness(19))
    const small = restingDrops(chart.add(vec2(0.0033, 0.081)), lattice(41), float(27), softness(41))
    const streaks = streakingDrops(chart, vec2(24, 11), float(5), softness(11))
    const wiped = streaks.w
    const smallMask = small.z.mul(wiped.oneMinus()).mul(pixel.smoothstep(0.0035, 0.009).oneMinus())
    const mediumMask = medium.z.mul(wiped.oneMinus())
    let slope: Node<'vec2'> = small.xy.mul(smallMask)
    slope = mix(slope, medium.xy, mediumMask)
    slope = mix(slope, large.xy, large.z)
    slope = mix(slope, streaks.xy, streaks.z)
    const drop = smallMask.max(mediumMask).max(large.z).max(streaks.z)
    // Condensation, thicker where the viewer breathes on it. Fingers and running drops wipe it away.
    const patches = mx_noise_float(p.mul(4.1).add(vec3(0, time.mul(0.03), 0))).mul(0.5).add(0.5)
    const breathing = time.mul(TAU / 4.6).sin().mul(0.12).add(0.88)
    const closest = facing.smoothstep(0.55, 0.98)
    const breath = near.smoothstep(0.05, 0.75).mul(closest.mul(0.55).add(0.45)).mul(breathing)
    const drawn = doodles(chart, 0).mul(near.smoothstep(0.02, 0.5))
    const fog = patches.mul(0.42).add(0.2).add(breath.mul(0.5)).clamp(0, 1).mul(wiped.mul(0.85).oneMinus()).mul(drawn.mul(0.92).oneMinus())
    const through = view.negate()
    // Curvature of the tube acts as a weak lens, drops as very strong ones.
    const lens = normal.mul(-0.22).add(through)
    const inDrop = through.sub(along.mul(slope.x).add(around.mul(slope.y)).mul(1.35)).sub(normal.mul(0.2))
    const world = (direction: Node<'vec3'>) => direction.normalize().transformDirection(modelWorldMatrix)
    const outside = city(world(lens), fog.mul(0.6).add(0.4))
    const sharp = city(world(inDrop), float(0.16))
    const steam = pigment(262, 45, 42).mul(0.16).add(outside.mul(0.35))
    const pane = mix(outside, steam.add(outside.mul(0.42)), fog.mul(0.75))
    const rim = slope.length().smoothstep(0.62, 1).mul(drop)
    const lensView = sharp.mul(rim.mul(-0.8).add(1)).mul(1.25)
    const caught = slope.dot(vec2(0.55, 0.83)).smoothstep(0.42, 0.72).mul(rim.oneMinus()).mul(drop)
    const shadow = mix(float(1), float(0.55), drop.mul(rim))
    this.colorNode = vec3(0.004, 0.004, 0.008)
    this.metalness = 0
    this.roughnessNode = mix(fog.mul(0.42).add(0.06), float(0.02), drop)
    this.specularIntensityNode = fog.mul(-0.55).add(1)
    this.normalNode = reliefNormal(knot, slope.mul(drop).mul(-0.75))
    // A faint reflection of the lit compartment hangs in the glass at shallow angles.
    const cabin = pigment(70, 85, 70).mul(facing.oneMinus().pow(3)).mul(viewLocal.y.mul(9).add(chart.x.mul(TAU * 40)).sin().smoothstep(0.1, 0.7).mul(0.5).add(0.5)).mul(0.13)
    this.emissiveNode = mix(pane, lensView, drop).mul(shadow).add(cabin).add(pigment(200, 45, 92).mul(caught).mul(0.24))
  }
}
