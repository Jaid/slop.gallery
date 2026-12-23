import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, mx_worley_noise_vec3, positionGeometry, time, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {glints} from '../../lib/glints.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

const lanes = 4
const perLane = 13
const laneWidth = knotCircumference / lanes
const spacing = knotLength / perLane
/** One school of koi, seen from above. Every lane around the tube swims its own way, and the lane count divides the circumference, so nobody ever meets a seam. */
function swim(position: Node<'vec2'>, seed: number) {
  const laneField = position.y.div(laneWidth).add(seed * 0.5)
  const lane = laneField.floor()
  const laneRandom = cellNoiseVec3(vec3(lane.mod(lanes).add(0.5), seed + 0.5, 3.5))
  const heading = laneRandom.x.step(0.5).mul(2).sub(1)
  const travel = position.x.mul(heading).sub(time.mul(laneRandom.y.mul(0.035).add(0.035))).add(laneRandom.z.mul(spacing)).div(spacing)
  const random = cellNoiseVec3(vec3(wrapCell(vec2(travel.floor(), lane), vec2(perLane, lanes)).add(0.5), seed + 11.5)).toVar()
  const size = random.x.mul(0.09).add(0.225)
  const wander = time.mul(random.y.mul(0.25).add(0.25)).add(random.z.mul(TAU)).sin().mul(0.022)
  const x = travel.fract().sub(0.5).mul(spacing).div(size).toVar()
  const beat = time.mul(random.y.mul(2.2).add(3.4)).add(random.x.mul(TAU))
  // The body wave starts behind the gills and grows toward the tail.
  const sway = x.oneMinus().sub(0.5).max(0).pow2().mul(0.085).mul(x.mul(6.5).add(beat).sin())
  const y = laneField.fract().sub(0.5).mul(laneWidth).mul(heading).sub(wander).div(size).sub(sway).toVar()
  return {
    beat,
    present: random.y.mul(7).fract().step(0.24),
    random,
    size,
    x,
    y,
  }
}
function halfWidth(x: Node<'float'>) {
  const u = x.negate().add(0.5).div(0.8).clamp(0, 1)
  return u.sqrt().mul(u.oneMinus().pow(0.8)).mul(0.235).add(u.mul(0.013))
}
function silhouette(x: Node<'float'>, y: Node<'float'>, beat: Node<'float'>) {
  const side = y.abs()
  const body = side.sub(halfWidth(x)).max(x.sub(0.5)).max(x.negate().sub(0.3))
  const spread = x.negate().sub(0.22).div(0.28).clamp(0, 1)
  const tail = side.sub(spread.pow(1.15).mul(0.125).add(0.012)).max(x.add(0.2)).max(x.negate().sub(0.5).add(side.div(0.125).oneMinus().max(0).mul(0.115)))
  const flutter = beat.mul(0.5).sin().mul(0.16).add(0.72)
  const fin = vec2(x.sub(0.15), side.sub(0.07))
  const finLocal = vec2(fin.y.mul(flutter.sin()).sub(fin.x.mul(flutter.cos())), fin.x.mul(flutter.sin()).add(fin.y.mul(flutter.cos())))
  const pectoral = finLocal.sub(vec2(0.045, 0.012)).div(vec2(0.095, 0.045)).length().sub(1).mul(0.045)
  return {
    body,
    fins: tail.min(pectoral),
    finLocal,
    side,
  }
}
/** Coverage only, for the shadows the koi cast on the pond floor. */
function koiShadow(position: Node<'vec2'>, seed: number) {
  const {beat, present, x, y, size} = swim(position, seed)
  const {body, fins} = silhouette(x, y, beat)
  return body.min(fins).mul(size).smoothstep(-0.012, 0.012).oneMinus().mul(present)
}
/** Coverage is analytic: `footprint` is the pixel size in metric units, from unwrapped coordinates. */
function koi(position: Node<'vec2'>, footprint: Node<'float'>, seed: number) {
  const {beat, present, random, size, x, y} = swim(position, seed)
  const {body, fins, finLocal, side} = silhouette(x, y, beat)
  const cover = (field: Node<'float'>) => field.mul(size).smoothstep(footprint.negate(), footprint).oneMinus()
  const bodyMask = cover(body).toVar()
  const rays = finLocal.y.div(finLocal.x.abs().add(0.03)).mul(34).cos().mul(0.5).add(0.5)
  const tailRays = y.div(x.negate().sub(0.1).max(0.03)).mul(52).cos().mul(0.5).add(0.5)
  const finMask = cover(fins).mul(bodyMask.oneMinus()).mul(mix(rays, tailRays, x.smoothstep(-0.2, -0.1).oneMinus()).mul(0.35).add(0.42))
  const across = side.div(halfWidth(x).max(0.01)).clamp()
  const roundness = across.mul(across).oneMinus().max(0).sqrt()
  // Kohaku, showa and gold ogon, dealt per fish
  const blotch = mx_noise_float(vec3(x.mul(5.2), y.mul(7), random.z.mul(83)))
  const ink = mx_noise_float(vec3(x.mul(6.4).add(5), y.mul(8), random.x.mul(71)))
  const edge = footprint.div(size).mul(6).add(0.025)
  const red = blotch.smoothstep(edge.negate(), edge).mul(x.smoothstep(-0.3, -0.24))
  const black = ink.smoothstep(edge.negate().add(0.13), edge.add(0.13)).mul(random.y.step(0.52))
  const pearl = color(hsl.integer(80, 45, 96))
  const vermilion = mix(color(hsl.integer(28, 100, 52)), color(hsl.integer(45, 100, 64)), roundness)
  const patterned = mix(mix(pearl, vermilion, red), color(hsl.integer(265, 30, 7)), black)
  const ogon = mix(color(hsl.integer(62, 100, 62)), color(hsl.integer(88, 100, 86)), roundness)
  const skin = mix(patterned, ogon, random.y.step(0.84))
  // Staggered scales, softened away before they can alias
  const rows = vec2(x.mul(34), y.mul(34))
  const scaleRow = rows.y.floor()
  const scaleLocal = vec2(rows.x.add(scaleRow.mod(2).mul(0.5)).fract(), rows.y.fract().sub(0.5))
  const scaleEdge = scaleLocal.length().sub(0.62).abs().smoothstep(0.04, 0.2).oneMinus()
  const scaleVisible = footprint.div(size).mul(34).smoothstep(0.12, 0.5).oneMinus().mul(x.smoothstep(0.24, 0.32).oneMinus())
  const spine = y.abs().smoothstep(0.004, 0.012).oneMinus().mul(x.smoothstep(-0.16, -0.1)).mul(x.smoothstep(0.1, 0.2).oneMinus())
  const eye = vec2(x.sub(0.4), side.sub(0.052)).length().smoothstep(0.009, 0.014).oneMinus()
  const gill = vec2(x.sub(0.36), y).length().sub(0.115).abs().smoothstep(0.003, 0.012).oneMinus().mul(x.step(0.36).oneMinus()).mul(across.smoothstep(0.35, 0.7))
  const gloss = across.sub(0.32).div(0.2).pow2().negate().exp().mul(y.step(0)).mul(0.3)
  const bodyColor = skin.mul(roundness.mul(0.72).add(0.28)).mul(scaleEdge.mul(scaleVisible).mul(0.42).oneMinus()).mul(spine.mul(0.4).oneMinus()).mul(gill.mul(0.4).oneMinus()).mul(eye.mul(0.96).oneMinus()).add(gloss)
  const finColor = mix(pearl, skin, 0.35).mul(0.85)
  return {
    alpha: bodyMask.max(finMask).clamp().mul(present),
    color: mix(finColor, bodyColor, bodyMask),
  }
}
const grid = vec2(18, 2)
const cellSize = vec2(knotLength / 18, knotCircumference / 2)
/** Where the lily pads float. Cheap enough to ask twice, once for the pads and once for their shadow. */
function lilyPad(position: Node<'vec2'>) {
  const cell = position.div(cellSize)
  const id = wrapCell(cell.floor(), grid)
  const random = cellNoiseVec3(vec3(id.add(0.5), 21.5)).toVar()
  const sway = vec2(time.mul(0.31).add(random.x.mul(TAU)).sin(), time.mul(0.23).add(random.y.mul(TAU)).cos()).mul(0.006)
  const local = cell.fract().sub(0.5).mul(cellSize).sub(random.xy.sub(0.5).mul(vec2(0.15, 0.13))).sub(sway).toVar()
  const present = random.z.step(0.4)
  const size = random.x.mul(0.035).add(0.072)
  const turn = random.y.mul(TAU).add(time.mul(random.x.sub(0.5)).mul(0.06))
  const angle = atan(local.y, local.x.add(0.000001))
  const spin = angle.sub(turn).div(TAU).fract().sub(0.5).mul(TAU)
  const radius = local.length().toVar()
  // The notch opens at the back of the pad, away from the branch cut of the angle.
  const notch = float(0.23).sub(spin.abs()).mul(radius)
  const wave = spin.mul(9).sin().mul(0.0016)
  const distance = radius.sub(size).sub(wave).max(notch).add(present.oneMinus())
  return {
    distance,
    local,
    present,
    radius,
    random,
    size,
    spin,
  }
}
/** Three whorls of petals around a golden heart. `bloom` runs from bud to open flower. */
function lotus(local: Node<'vec2'>, random: Node<'vec3'>, bloom: Node<'float'>, footprint: Node<'float'>) {
  const radius = local.length()
  const angle = atan(local.y, local.x.add(0.000001)).div(TAU)
  let rgb: Node<'vec3'> = vec3(0)
  let alpha: Node<'float'> = float(0)
  let height: Node<'float'> = float(0)
  for (const [index, {count, reach}] of [{
    count: 9,
    reach: 0.078,
  }, {
    count: 8,
    reach: 0.058,
  }, {
    count: 6,
    reach: 0.038,
  }].entries()) {
    const length = bloom.mul(0.45).add(0.55).mul(reach)
    const sector = angle.mul(count).add(random.x.mul(7)).add(index * 0.43)
    const swing = sector.fract().sub(0.5).mul(TAU / count)
    const t = radius.div(length)
    const lateral = swing.sin().mul(radius)
    const half = t.mul(Math.PI).clamp(0, Math.PI).sin().pow(0.62).mul(length).mul(Math.PI / count * 0.62)
    const distance = lateral.abs().sub(half).max(radius.sub(length))
    const mask = distance.smoothstep(footprint.negate(), footprint).oneMinus()
    const across = lateral.div(half.max(0.0005)).clamp(-1, 1)
    const cup = across.mul(across).oneMinus().max(0).sqrt()
    const veins = across.mul(16).cos().mul(0.07).add(0.93)
    const petal = mix(color(hsl.integer(95, 55, 93)), color(hsl.integer(355, 82, 66)), t.smoothstep(0.35, 1.05)).mul(cup.mul(0.45).add(0.55)).mul(veins).mul(t.smoothstep(0, 0.75).mul(0.6).add(0.4))
    rgb = mix(rgb, petal, mask)
    alpha = alpha.max(mask)
    height = mix(height, cup.mul(0.004).add(t.mul(0.004)).add(index * 0.003), mask)
  }
  const heart = radius.smoothstep(0.008, 0.0125).oneMinus()
  const stamen = mx_noise_float(vec3(local.mul(520), random.y.mul(31))).mul(0.5).add(0.7)
  return {
    alpha: alpha.max(heart),
    color: mix(rgb, color(hsl.integer(80, 100, 74)).mul(stamen), heart),
    glow: radius.div(0.05).pow2().negate().exp(),
    height: height.add(heart.mul(0.003)),
  }
}
const ringGrid = vec2(18, 2)
const ringCell = vec2(knotLength / 18, knotCircumference / 2)
/** Slope of the rings left by something touching the surface. Each cell drops a new one at a new place whenever the last has faded. */
function rings(metric: Node<'vec2'>, strength: Node<'float'>) {
  const cell = metric.div(ringCell).add(vec2(0.5, 0.5))
  const id = wrapCell(cell.floor(), ringGrid)
  const pace = cellNoiseVec3(vec3(id.add(0.5), 41.5))
  const clock = time.mul(pace.x.mul(0.16).add(0.2)).add(pace.y.mul(7))
  const drop = cellNoiseVec3(vec3(id.add(0.5), clock.floor().add(60.5)))
  const age = clock.fract()
  const offset = cell.fract().sub(0.5).mul(ringCell).sub(drop.xy.sub(0.5).mul(0.09))
  const radius = offset.length().max(0.0001)
  const front = radius.sub(age.mul(0.15))
  const envelope = front.div(0.024).pow2().negate().exp().mul(age.oneMinus().pow2()).mul(age.smoothstep(0, 0.08))
  return offset.div(radius).mul(front.mul(330).cos()).mul(envelope).mul(strength)
}
/** A moonlit pond bent into a knot. Two schools of koi and the pond floor are separate strata below a refracting surface, so everything beneath the lilies slides as you walk. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.36)
    this.name = knotData.id
    const p = positionGeometry
    const {along, around, bend, facing, lift, metric, normal, ray} = tubeFrame()
    const {near, intimate} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.7).max(0.00002).toVar()
    // Water surface: a slow swell in object space plus expanding rings
    let slope: Node<'vec3'> = vec3(0)
    for (const [x, y, z, speed, amplitude] of [[9, 5, -7, 0.7, 0.016], [-6, 11, 8, 0.9, 0.014], [17, -13, 12, 1.3, 0.011], [-23, 9, 21, 1.7, 0.008], [31, 27, -19, 2.1, 0.006]]) {
      const wave = vec3(x, y, z)
      slope = slope.add(wave.normalize().mul(p.dot(wave).add(time.mul(speed)).add(p.dot(wave.zxy).mul(0.6).sin()).cos().mul(amplitude)))
    }
    const ripple = vec2(slope.dot(along), slope.dot(around)).add(rings(metric, near.mul(0.11).add(0.05))).toVar()
    const slant = ray(1.33)
    const below = (depth: Node<'float'>) => metric.sub(slant.mul(depth)).sub(ripple.mul(depth.mul(0.55)))
    // Pond floor
    const floorDepth = float(0.088)
    const floorPoint = p.sub(lift(slant.add(ripple.mul(0.5))).add(normal).mul(floorDepth))
    const stones = mx_worley_noise_vec3(floorPoint.mul(27), 1, 0)
    const stoneTone = cellNoiseVec3(floorPoint.mul(9)).x
    const stone = stones.y.sub(stones.x).smoothstep(0.02, 0.4)
    const moss = mx_noise_float(floorPoint.mul(8)).mul(0.5).add(0.5)
    const floorColor = mix(color(hsl.integer(225, 95, 12)), mix(color(hsl.integer(165, 85, 24)), color(hsl.integer(222, 80, 32)), stoneTone.mul(0.6).add(moss.mul(0.4))), stone)
    // A drifting cell net and a drifting ridge net multiply into the light that water throws on its bed.
    const cells = mx_worley_noise_vec3(floorPoint.mul(11).add(vec3(time.mul(0.21), time.mul(-0.16), time.mul(0.13))), 1, 0)
    const ridges = mx_noise_float(floorPoint.mul(12).add(vec3(time.mul(-0.19), time.mul(0.14), time.mul(-0.23)))).abs().oneMinus().pow(5)
    const caustic = cells.y.sub(cells.x).smoothstep(0, 0.28).oneMinus().mul(ridges.mul(0.8).add(0.35)).pow(1.6).toVar()
    // The koi rise as you lean in.
    const shallow = mix(float(0.03), float(0.012), intimate).toVar()
    const deep = mix(float(0.062), float(0.046), intimate).toVar()
    const upper = koi(below(shallow), footprint, 1)
    const lower = koi(below(deep), footprint, 2)
    const moon = vec2(0.012, 0.02)
    const upperShadow = koiShadow(below(floorDepth).add(moon.mul(1.6)), 1)
    const lowerShadow = koiShadow(below(floorDepth).add(moon.mul(0.7)), 2)
    const abyss = color(hsl.integer(232, 98, 13))
    const murk = (rgb: Node<'vec3'>, depth: Node<'float'>) => mix(abyss.mul(0.6), rgb.mul(vec3(0.42, 0.86, 1).pow(vec3(depth.mul(16)))), depth.mul(-13).exp())
    let pond: Node<'vec3'> = murk(floorColor.mul(upperShadow.max(lowerShadow).mul(0.72).oneMinus()).add(color(hsl.integer(180, 90, 78)).mul(caustic).mul(0.55).mul(upperShadow.mul(0.8).oneMinus())), floorDepth)
    pond = mix(pond, murk(lower.color.mul(caustic.mul(0.5).add(0.85)), deep), lower.alpha)
    pond = mix(pond, murk(upper.color.mul(caustic.mul(0.45).add(0.95)), shallow), upper.alpha)
    // Lily pads float on the skin of the water and shade what swims beneath.
    const pad = lilyPad(metric)
    const padShadow = lilyPad(below(float(0.03)).add(moon)).distance.smoothstep(-0.02, 0.012).oneMinus()
    pond = pond.mul(padShadow.mul(0.6).oneMinus())
    const padMask = pad.distance.smoothstep(footprint.negate(), footprint).oneMinus().toVar()
    const rim = pad.distance.add(0.004).abs().smoothstep(0.0012, 0.0045).oneMinus()
    const veinField = pad.spin.mul(9).cos().abs()
    const veinWidth = footprint.div(pad.radius.max(0.004)).mul(9).add(0.05)
    const vein = veinField.smoothstep(0, veinWidth).oneMinus().mul(pad.radius.smoothstep(0.004, 0.012)).mul(pad.distance.smoothstep(-0.01, -0.002).oneMinus())
    const mottled = mx_noise_float(vec3(pad.local.mul(46), pad.random.x.mul(19)))
    const padColor = mix(mix(color(hsl.integer(152, 85, 27)), color(hsl.integer(128, 82, 44)), pad.radius.div(pad.size).pow2().mul(0.75).add(mottled.mul(0.2)).clamp()), color(hsl.integer(120, 72, 66)), vein.mul(0.6)).toVar()
    const paintedPad = mix(padColor, color(hsl.integer(25, 78, 36)), rim.mul(0.8))
    // Dew collects on the pads.
    const dewCell = pad.local.div(0.015).add(37)
    const dewRandom = cellNoiseVec3(vec3(dewCell.floor().add(0.5), pad.random.y.mul(53)))
    const dewOffset = dewCell.fract().sub(dewRandom.xy.mul(0.4).add(0.3))
    const dewRadius = dewRandom.z.sub(0.6).max(0).mul(0.62).add(0.0001)
    const dewDistance = dewOffset.length().div(dewRadius)
    const dew = dewDistance.smoothstep(0.86, 1).oneMinus().mul(dewRandom.z.step(0.64)).mul(padMask).mul(rim.oneMinus())
    // Some pads carry a lotus, which opens for company.
    const flowering = pad.present.mul(pad.random.z.step(0.72))
    const flower = lotus(pad.local.add(vec2(0.004, -0.006)), pad.random, near.smoothstep(0.1, 0.75), footprint)
    const flowerMask = flower.alpha.mul(flowering).toVar()
    const solid = padMask.max(flowerMask).toVar()
    const surface = mix(mix(pond, mix(paintedPad, paintedPad.mul(1.5), dew), padMask), flower.color, flowerMask).toVar()
    // The pond keeps its own light. Only what floats on it is lit by the room.
    this.colorNode = mix(pond.mul(0.12), surface.mul(0.6), solid)
    this.metalness = 0
    const matte = solid.mul(dew.mul(flowerMask.oneMinus()).oneMinus())
    this.roughnessNode = mix(float(0.05), float(0.42), matte)
    this.ior = 1.33
    this.clearcoatNode = matte.oneMinus().mul(0.25)
    this.clearcoatRoughness = 0.015
    // Relief of leaves and petals from screen space, water and dew analytically
    const leafHeight = padMask.mul(0.004).add(vein.mul(-0.0006)).add(rim.mul(0.0016)).mul(flowerMask.oneMinus()).add(flower.height.mul(flowerMask)).toVar()
    const leafSlope = vec2(leafHeight.dFdx(), leafHeight.dFdy())
    const metricX = metric.dFdx()
    const metricY = metric.dFdy()
    const determinant = metricX.x.mul(metricY.y).sub(metricX.y.mul(metricY.x))
    const leafGradient = vec2(leafSlope.x.mul(metricY.y).sub(leafSlope.y.mul(metricX.y)), leafSlope.y.mul(metricX.x).sub(leafSlope.x.mul(metricY.x))).div(determinant.abs().max(1e-12).mul(determinant.sign())).clamp(-1.2, 1.2)
    const dewSlope = dewOffset.div(dewRadius).mul(-1.1).mul(dew)
    const waterNormal = bend(ripple)
    this.normalNode = mix(waterNormal, bend(leafGradient.add(dewSlope)), solid).normalize()
    this.clearcoatNormalNode = this.normalNode
    // Moonlight: a cold glitter path on the ripples, and a glow the water itself keeps
    const glitter = glints(waterNormal, 420).add(glints(waterNormal, 60).mul(0.12)).mul(matte.oneMinus())
    const pulse = time.mul(0.6).add(pad.random.x.mul(TAU)).sin().mul(0.12).add(0.88)
    this.emissiveNode = pond.mul(solid.oneMinus()).mul(mix(float(0.62), float(0.34), facing.oneMinus()))
      .add(color(hsl.integer(225, 70, 93)).mul(glitter).mul(0.85))
      .add(flower.color.mul(flowerMask).mul(0.42).mul(pulse))
      .add(color(hsl.integer(350, 90, 72)).mul(flower.glow).mul(flowering).mul(flowerMask.oneMinus()).mul(0.13).mul(pulse))
      .add(color(hsl.integer(190, 60, 94)).mul(dewDistance.sub(0.35).abs().smoothstep(0, 0.5).oneMinus()).mul(dew).mul(0.22))
  }
}
