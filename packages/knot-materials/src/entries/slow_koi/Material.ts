import type {Node, Texture} from 'three/webgpu'

import {float, Fn, mix, mx_noise_float, positionGeometry, time, vec2, vec3, vec4} from 'three/tsl'

import {cellHash} from '../../candidates/claude_opus/lib/cellHash.ts'
import {chartAtDepth, knotChart, refractedView, reliefNormal} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {knotCircumference} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {inkFill} from '../../lib/atelier.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import knotData from './data.ts'

/** Stretches of river per lap and lanes around the tube. One stretch holds at most one koi per lane. */
const school = vec2(12, 3)
/** Length of one stretch and width of one lane in object space. */
const cellSize = vec2(7.177 / 12, 0.2723)
/** Smooth-edged ellipse, as an approximate distance. */
const ellipse = (point: Node<'vec2'>, center: Node<'vec2'>, radii: Node<'vec2'>) => point.sub(center).div(radii).length().sub(1).mul(radii.x.min(radii.y))
const turned = (point: Node<'vec2'>, angle: Node<'float'>) => vec2(point.x.mul(angle.cos()).add(point.y.mul(angle.sin())), point.y.mul(angle.cos()).sub(point.x.mul(angle.sin())))
/**
 * One school of koi, all heading the same way. Returns their linear color in `rgb`, already shaded, and coverage in `a`.
 * @param chart position on the tube
 * @param heading 1 swims toward increasing x, −1 against it
 * @param blur edge softness in object units
 */
const koiSchool = Fn(([chart, heading, seed, blur]: [Node<'vec2'>, Node<'float'>, Node<'float'>, Node<'float'>]) => {
  const drift = time.mul(0.085).mul(heading)
  const lane = chart.y.mul(school.y).add(seed.mul(0.137))
  const laneIndex = lane.floor()
  const laneHash = cellHash(vec2(0, laneIndex), school, seed.add(20))
  const stretch = chart.x.mul(school.x).sub(drift.mul(laneHash.x.mul(0.4).add(0.8).mul(5).round().div(5))).add(laneHash.y)
  const cell = vec2(stretch.floor(), laneIndex)
  const hash = cellHash(cell, school, seed)
  const hash2 = cellHash(cell, school, seed.add(7))
  const local = vec2(stretch, lane).fract().sub(0.5).mul(cellSize)
  // x runs from nose to tail. The swimming wave grows toward the tail.
  const size = hash.x.mul(0.22).add(0.86)
  const wander = time.mul(0.31).add(hash.y.mul(TAU)).sin().mul(0.022)
  const raw = vec2(local.x.mul(heading).negate(), local.y.add(wander)).div(size)
  const nose = raw.x.add(0.17)
  const beat = nose.mul(17).sub(time.mul(hash.z.mul(0.8).add(2.7))).add(hash.y.mul(TAU))
  const bend = beat.sin().mul(nose.max(0).mul(nose.max(0)).mul(0.2).add(0.0035))
  const point = vec2(nose, raw.y.sub(bend))
  const t = point.x.div(0.27)
  // Plump shoulders, slender tail stem.
  const girth = t.clamp(0, 1).pow(0.52).mul(t.clamp(0, 1).mul(-0.9).add(1)).mul(0.079).add(0.0015)
  const body = point.y.abs().sub(girth).max(point.x.negate()).max(point.x.sub(0.262)).mul(0.86)
  const flutter = beat.sub(1.2).sin().mul(0.25)
  const tailPoint = turned(point.sub(vec2(0.245, 0)), flutter)
  const tailLength = tailPoint.x.div(0.12)
  const fork = tailPoint.y.abs().sub(tailLength.mul(0.047).add(0.006)).max(tailPoint.x.negate()).max(tailPoint.x.sub(tailPoint.y.abs().mul(1.15).add(0.062)))
  const mirrored = vec2(point.x, point.y.abs())
  const paddle = time.mul(1.7).add(hash.y.mul(20)).sin().mul(0.16)
  const pectoralPoint = turned(mirrored.sub(vec2(0.076, 0.03)), paddle.add(0.75))
  const pectoral = ellipse(pectoralPoint, vec2(0.031, 0), vec2(0.036, 0.0165))
  const pelvicPoint = turned(mirrored.sub(vec2(0.15, 0.024)), paddle.mul(0.6).add(0.5))
  const pelvic = ellipse(pelvicPoint, vec2(0.018, 0), vec2(0.021, 0.009))
  const fins = fork.min(pectoral).min(pelvic)
  const rays = tailPoint.y.div(tailPoint.x.max(0.01)).mul(34).sin().mul(0.5).add(0.5)
  // Markings: kohaku, sanke, ogon and a rare ink-black one.
  const patch = mx_noise_float(vec3(point.mul(vec2(21, 26)), hash.y.mul(50))).add(0.1)
  const red = patch.smoothstep(-0.02, 0.05).mul(t.smoothstep(0.88, 0.78))
  const ink = mx_noise_float(vec3(point.mul(vec2(34, 40)), hash.z.mul(50).add(9))).smoothstep(0.24, 0.31)
  const white = pigment(75, 45, 95)
  const vermilion = mix(pigment(33, 100, 56), pigment(45, 100, 64), t)
  const kohaku = mix(white, vermilion, red)
  const sanke = mix(kohaku, pigment(260, 35, 9), ink)
  const ogon = mix(pigment(76, 95, 76), pigment(62, 100, 63), t)
  const shadow = mix(pigment(255, 30, 14), vermilion, patch.smoothstep(0.16, 0.24))
  let coat: Node<'vec3'> = mix(kohaku, sanke, hash2.x.step(0.45))
  coat = mix(coat, ogon, hash2.x.step(0.7))
  coat = mix(coat, shadow, hash2.x.step(0.9))
  // Overlapping scales, visible once a pixel is small enough.
  const scalePoint = vec2(point.x.mul(105), point.y.mul(105))
  const scaleRow = scalePoint.x.floor()
  const scaleCell = vec2(scalePoint.x, scalePoint.y.add(scaleRow.mul(0.5))).fract().sub(vec2(0, 0.5))
  const scale = scaleCell.length().sub(0.68).abs().smoothstep(0.04, 0.2).oneMinus()
  const scales = scale.mul(t.smoothstep(0.2, 0.32)).mul(blur.smoothstep(0.0014, 0.0045).oneMinus())
  const across = point.y.div(girth.max(0.004)).clamp(-1, 1)
  const round = across.mul(across).oneMinus().max(0).sqrt()
  const spine = across.mul(across).mul(-26).exp().mul(t.smoothstep(0.24, 0.4)).mul(t.smoothstep(0.95, 0.7))
  const gleam = across.sub(0.32).mul(3.6).pow(2).negate().exp().mul(0.42)
  const shaded = coat.mul(round.mul(0.72).add(0.28)).mul(scales.mul(-0.34).add(1)).mul(spine.mul(-0.16).add(1)).add(vec3(gleam).mul(coat.mul(0.6).add(0.12)))
  const eye = mirrored.sub(vec2(0.03, 0.0225)).length().sub(0.0048)
  const cheek = mirrored.sub(vec2(0.02, 0)).length().sub(0.047).abs().sub(0.0008)
  const head = mix(shaded.mul(inkFill(cheek, blur).mul(0.28).oneMinus()), vec3(0.006), inkFill(eye, blur))
  const bodyCover = inkFill(body, blur)
  const finCover = inkFill(fins, blur).mul(rays.mul(0.22).add(0.5))
  const finColor = mix(coat, white, 0.45).mul(rays.mul(0.3).add(0.62))
  const alone = hash2.z.step(0.2)
  return vec4(mix(finColor, head, bodyCover), bodyCover.max(finCover).mul(alone))
}).setLayout({
  name: 'koiSchool',
  type: 'vec4',
  inputs: [{
    type: 'vec2',
    name: 'chart',
  }, {
    type: 'float',
    name: 'heading',
  }, {
    type: 'float',
    name: 'seed',
  }, {
    type: 'float',
    name: 'blur',
  }],
})
/** Cells of a square lattice that closes around the tube, in cells per lap and per turn. */
const lattice = (around: number) => vec2(Math.round(7.177 / knotCircumference * around), around)
/** Slopes of rings that spread from random spots, where rain, insects or curious koi touch the surface. */
const ripples = (chart: Node<'vec2'>, around: number, speed: number, seed: number) => {
  const count = lattice(around)
  const position = chart.mul(count)
  const cell = position.floor()
  const offset = cellHash(cell, count, seed)
  const clock = time.mul(speed).add(offset.z)
  const drop = cellHash(cell, count, clock.floor().mod(64).add(seed + 1))
  const age = clock.fract()
  const point = position.fract().sub(drop.xy.mul(0.4).add(0.3))
  const radius = point.length()
  const front = radius.sub(age.mul(0.42))
  const envelope = front.mul(front).mul(-420).exp().mul(age.oneMinus().pow(2)).mul(radius.smoothstep(0.5, 0.3))
  return point.div(radius.max(0.001)).mul(front.mul(95).cos()).mul(envelope).mul(drop.z.step(0.35))
}
/** Bright web that waves focus on the river bed. */
const caustics = (chart: Node<'vec2'>) => {
  let point = chart.mul(vec2(TAU * 27, TAU * 3))
  let web: Node<'float'> = float(0)
  for (let octave = 0; octave < 3; octave++) {
    const clock = time.mul(0.5 + octave * 0.13)
    point = point.add(vec2(point.y.add(clock).sin(), point.x.sub(clock.mul(0.8)).cos()).mul(0.8))
    web = web.add(point.x.sin().add(point.y.cos()).abs().add(0.09).reciprocal().mul(0.055))
  }
  return web.pow(1.7)
}
/** An endless jade river seen from above. Two schools of koi pass each other over a pebbled bed, below drifting petals and rings of rain. The water refracts everything beneath it, and the koi rise when the viewer comes close. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.7)
    this.name = knotData.id
    const p = positionGeometry
    const knot = knotChart()
    const {chart, facing, near} = knot
    // Long swell with integer windings, so it closes on itself.
    const wave = (alongTurns: number, aroundTurns: number, speed: number, height: number) => {
      const phase = chart.x.mul(TAU * alongTurns).add(chart.y.mul(TAU * aroundTurns)).add(time.mul(speed))
      return vec2(alongTurns / 7.177, aroundTurns / knotCircumference).mul(TAU).mul(phase.cos().mul(height))
    }
    const swell = wave(31, 2, 0.9, 0.0007).add(wave(-44, 5, 1.2, 0.00045)).add(wave(83, -6, -1.7, 0.00022)).add(wave(121, 11, 2.3, 0.00012))
    const rain = ripples(chart, 4, 0.32, 3).mul(0.2).add(ripples(chart.add(vec2(0.013, 0.13)), 7, 0.45, 8).mul(0.13))
    const slope = swell.add(rain)
    const straight = refractedView(knot)
    const inward = vec3(straight.xy.add(slope.mul(0.32)), straight.z).normalize()
    // Pebbled bed with moss and light webs.
    const bed = chartAtDepth(knot, inward, 0.047)
    const pebbleCount = lattice(18)
    const pebblePosition = bed.chart.mul(pebbleCount)
    let nearest: Node<'float'> = float(9)
    let second: Node<'float'> = float(9)
    let stone: Node<'vec3'> = vec3(0)
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const cell = pebblePosition.sub(0.5).floor().add(vec2(x, y))
      const hash = cellHash(cell, pebbleCount, 6)
      const distance = pebblePosition.sub(cell).sub(hash.xy.mul(0.6).add(0.2)).length()
      const closer = distance.lessThan(nearest)
      second = closer.select(nearest, second.min(distance))
      stone = closer.select<'vec3'>(hash, stone)
      nearest = nearest.min(distance)
    }
    const pebble = second.sub(nearest).smoothstep(0.02, 0.42)
    const mossy = mx_noise_float(p.mul(5.3)).mul(0.5).add(0.5)
    const pebbleColor = mix(mix(pigment(120, 45, 24), pigment(195, 50, 38), stone.x), mix(pigment(85, 55, 52), pigment(145, 90, 26), mossy), stone.y.mul(0.7))
    const light = caustics(bed.chart)
    const jade = vec3(13, 4, 6.4)
    const murk = (travel: Node<'float'>) => jade.mul(travel).negate().exp()
    const water = mix(pigment(178, 100, 14), pigment(165, 100, 30), facing)
    const seen = (below: Node<'vec3'>, travel: Node<'float'>) => mix(water, below, murk(travel))
    let river: Node<'vec3'> = seen(pebbleColor.mul(pebble).mul(light.mul(0.85).add(0.2)), bed.travel)
    // Two schools. The upper one comes to greet whoever leans over the water.
    const rise = near.smoothstep(0.1, 0.9)
    const layers = [
      {
        depth: float(0.034),
        heading: -1,
        seed: 11,
        dim: 0.7,
      },
      {
        depth: mix(float(0.022), float(0.01), rise),
        heading: 1,
        seed: 41,
        dim: 1,
      },
    ]
    for (const {depth, heading, seed, dim} of layers) {
      const plane = chartAtDepth(knot, inward, depth)
      const shadowSpot = bed.chart.add(vec2(0.0035, 0.022))
      const shadow = koiSchool(shadowSpot, float(heading), float(seed), float(0.02)).w
      river = river.mul(shadow.mul(-0.5).add(1))
      const koi = koiSchool(plane.chart, float(heading), float(seed), knot.pixel.mul(0.9))
      const dapple = caustics(plane.chart).mul(0.5).add(1)
      river = mix(river, seen(koi.xyz.mul(dapple).mul(dim), plane.travel), koi.w)
    }
    // Cherry petals float on the surface and dent it.
    const petalCount = lattice(5)
    const petalFlow = chart.mul(petalCount).sub(vec2(time.mul(0.06), 0))
    const petalHash = cellHash(petalFlow.floor(), petalCount, 15)
    const spin = petalHash.x.mul(TAU).add(time.mul(petalHash.y.sub(0.5)).mul(0.5))
    const petalRaw = petalFlow.fract().sub(petalHash.yz.mul(0.4).add(0.3))
    const petalPoint = vec2(petalRaw.x.mul(spin.cos()).add(petalRaw.y.mul(spin.sin())), petalRaw.y.mul(spin.cos()).sub(petalRaw.x.mul(spin.sin())))
    const petalWidth = petalPoint.x.add(0.15).div(0.3).clamp(0, 1)
    const petalShape = petalPoint.y.abs().sub(petalWidth.mul(petalWidth.mul(-0.62).add(1)).max(0).sqrt().mul(petalWidth.sqrt()).mul(0.17))
      .max(petalPoint.x.abs().sub(0.15)).max(float(0.035).sub(petalPoint.sub(vec2(0.165, 0)).length()))
    const present = petalHash.x.step(0.66)
    const petalPixel = knot.pixel.div(knotCircumference / 5)
    const petal = inkFill(petalShape, petalPixel).mul(present)
    const petalVein = petalPoint.y.mul(150).sin().mul(0.05).mul(near)
    const petalColor = mix(pigment(0, 85, 74), pigment(350, 60, 93), petalWidth.oneMinus().mul(0.4).add(petalPoint.y.abs().mul(4))).mul(petalVein.add(1))
    const petalShade = inkFill(petalShape.sub(0.015).add(petalPoint.y.mul(0.05)), float(0.035)).mul(present).mul(petal.oneMinus()).mul(0.4)
    river = river.mul(petalShade.oneMinus())
    // Glints of an unseen moon break on the rings.
    const crest = rain.dot(vec2(0.6, 0.8)).max(0).mul(9).pow(2)
    this.colorNode = mix(vec3(0), petalColor.mul(0.75), petal)
    this.metalness = 0
    this.roughnessNode = mix(float(0.045), float(0.6), petal)
    this.ior = 1.333
    this.normalNode = reliefNormal(knot, mix(slope, petalPoint.mul(1.4), petal))
    this.emissiveNode = river.mul(petal.oneMinus()).mul(facing.oneMinus().pow(4).mul(-0.8).add(1)).add(pigment(170, 70, 88).mul(crest).mul(petal.oneMinus()).mul(0.3)).add(petalColor.mul(petal).mul(0.16))
  }
}
