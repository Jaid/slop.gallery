import type {Node, Texture} from 'three/webgpu'

import {float, Fn, mix, normalViewGeometry, time, vec2, vec3} from 'three/tsl'

import {cellHash} from '../../candidates/claude_opus/lib/cellHash.ts'
import {chartAtDepth, knotChart, refractedView, reliefNormal} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {inkFill} from '../../lib/atelier.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import knotData from './data.ts'

/** Great wheels along and around the tube. Both counts must stay even, since neighbors turn in opposite directions. */
const wheelCount = vec2(18, 2)
/** Has to be divisible by four, so every wheel meshes with all four neighbors. */
const wheelTeeth = 48
const beatsPerSecond = 5
const angleOf = (point: Node<'vec2'>) => point.y.atan(point.x.add(1e-6))
const foldAngle = (angle: Node<'float'>, count: number) => {
  const step = TAU / count
  return angle.sub(angle.div(step).round().mul(step))
}
/** Skeletonized wheel body: rim, hub and slightly swept spokes. */
const wheelBody = (radius: Node<'float'>, angle: Node<'float'>, outer: Node<'float'>, options: {
  hub: number
  rim: number
  spokes: number
  sweep: number
  width: number
}) => {
  const spoke = foldAngle(angle.add(radius.mul(options.sweep)), options.spokes).sin().mul(radius).abs().sub(options.width)
  const opening = radius.sub(options.rim).max(float(options.hub).sub(radius)).max(spoke.negate())
  return outer.max(opening.negate())
}
/** Signed distance to the train of great wheels, in cells. `turn` is the rotation in teeth. */
const greatWheels = Fn(([position, turn]: [Node<'vec2'>, Node<'float'>]) => {
  const cell = position.floor()
  const odd = cell.x.add(cell.y).mul(0.5).fract().mul(2)
  const direction = odd.mul(-2).add(1)
  const point = position.fract().sub(0.5)
  const radius = point.length()
  const phase = turn.mul(TAU / wheelTeeth).mul(direction)
  const angle = angleOf(point).add(phase)
  const tooth = angle.mul(wheelTeeth).add(odd.mul(Math.PI)).cos().mul(1.7).clamp(-1, 1)
  const outer = radius.sub(tooth.mul(0.017).add(0.484)).mul(0.6)
  return wheelBody(radius, angle, outer, {
    hub: 0.115,
    rim: 0.385,
    spokes: 5,
    sweep: 1.1,
    width: 0.026,
  })
}).setLayout({
  name: 'greatWheels',
  type: 'float',
  inputs: [{
    type: 'vec2',
    name: 'position',
  }, {
    type: 'float',
    name: 'turn',
  }],
})
/** Position relative to the closest gap between four great wheels, and the identity of that gap. */
const gapAt = (position: Node<'vec2'>) => {
  const shifted = position.add(0.5)
  return {
    point: shifted.fract().sub(0.5),
    hash: cellHash(shifted.floor(), wheelCount, 2),
  }
}
/** Small steel wheels riding above some of the gaps. */
const smallWheels = Fn(([position, turn]: [Node<'vec2'>, Node<'float'>]) => {
  const {point, hash} = gapAt(position)
  const radius = point.length()
  const angle = angleOf(point).sub(turn.mul(TAU / 32))
  const outer = radius.sub(angle.mul(32).cos().mul(1.6).clamp(-1, 1).mul(0.012).add(0.235)).mul(0.65)
  const wheel = wheelBody(radius, angle, outer, {
    hub: 0.06,
    rim: 0.18,
    spokes: 4,
    sweep: 0,
    width: 0.017,
  })
  return hash.x.lessThan(0.5).select(float(1), wheel)
}).setLayout({
  name: 'smallWheels',
  type: 'float',
  inputs: [{
    type: 'vec2',
    name: 'position',
  }, {
    type: 'float',
    name: 'turn',
  }],
})
/** Balance wheels with their timing screws, which swing to and fro above the other gaps. */
const balanceWheels = Fn(([position, swing]: [Node<'vec2'>, Node<'float'>]) => {
  const {point, hash} = gapAt(position)
  const radius = point.length()
  const angle = angleOf(point).add(swing.mul(hash.y.step(0.5).mul(2).sub(1)))
  const ring = radius.sub(0.282).abs().sub(0.018)
  const arm = foldAngle(angle, 3).sin().mul(radius).abs().sub(0.013).max(radius.sub(0.28))
  const folded = foldAngle(angle, 18)
  const screw = vec2(folded.cos(), folded.sin()).mul(radius).sub(vec2(0.31, 0)).abs().sub(vec2(0.013, 0.011))
  const wheel = ring.min(arm).min(screw.x.max(screw.y)).min(radius.sub(0.045))
  return hash.x.lessThan(0.5).select(wheel, float(1))
}).setLayout({
  name: 'balanceWheels',
  type: 'float',
  inputs: [{
    type: 'vec2',
    name: 'position',
  }, {
    type: 'float',
    name: 'swing',
  }],
})
/** The breathing hairspring inside each balance wheel, an Archimedean spiral that winds and unwinds with the swing. */
const hairsprings = (position: Node<'vec2'>, swing: Node<'float'>) => {
  const {point, hash} = gapAt(position)
  const radius = point.length()
  const pitch = 0.021
  const handedness = hash.y.step(0.5).mul(2).sub(1)
  const winding = angleOf(point).add(swing.mul(handedness).mul(radius.smoothstep(0.2, 0.05))).div(TAU)
  const coil = radius.div(pitch).sub(winding).fract().sub(0.5).abs().mul(pitch).sub(0.0032)
  const spring = coil.max(radius.sub(0.2)).max(float(0.05).sub(radius))
  return hash.x.lessThan(0.5).select(spring, float(1))
}
const smoothMin = (a: Node<'float'>, b: Node<'float'>, k: number) => {
  const h = float(k).sub(a.sub(b).abs()).max(0).div(k)
  return a.min(b).sub(h.mul(h).mul(k / 4))
}
/** The bridges that hold every pivot: one long wave on the first row, single cocks on the second. */
const bridges = Fn(([position]: [Node<'vec2'>]) => {
  const cell = position.floor()
  const point = position.fract().sub(0.5)
  const second = cell.y.mul(0.5).fract().mul(2)
  const pivot = point.length().sub(0.125)
  const wave = point.y.abs().sub(point.x.mul(TAU).cos().mul(-0.018).add(0.072))
  const cock = vec2(point.x, point.y.sub(point.y.clamp(0, 0.42))).length().sub(0.066)
  const arm = second.greaterThan(0.5).select(cock, wave)
  return smoothMin(pivot, arm, 0.09)
}).setLayout({
  name: 'bridges',
  type: 'float',
  inputs: [{
    type: 'vec2',
    name: 'position',
  }],
})
/** Position relative to the closest blued screw. */
const screwAt = (position: Node<'vec2'>) => {
  const cell = position.floor()
  const second = cell.y.mul(0.5).fract().mul(2).greaterThan(0.5)
  const long = position.add(vec2(0.5, 0))
  const cellHere = second.select(cell, long.floor())
  const point = second.select(position.fract().sub(vec2(0.5, 0.92)), long.fract().sub(0.5))
  return {
    point,
    hash: cellHash(cellHere, wheelCount, 9),
  }
}
/** Average edge length of one wheel cell in object space. */
const knotCell = 0.4
type Finish = {
  color: Node<'vec3'>
  /** Direction of the brush strokes, scaled by how visible they are. */
  grain: Node<'vec2'>
  light: Node<'vec3'>
  metal: Node<'float'>
  roughness: Node<'float'>
  slope: Node<'vec2'>
}
const layOver = (below: Finish, above: Finish, coverage: Node<'float'>): Finish => ({
  color: mix(below.color, above.color, coverage),
  grain: mix(below.grain, above.grain, coverage),
  light: mix(below.light, above.light, coverage),
  metal: mix(below.metal, above.metal, coverage),
  roughness: mix(below.roughness, above.roughness, coverage),
  slope: mix(below.slope, above.slope, coverage),
})
/** Mirror-polished chamfer along the outline of a part, the way movements are finished by hand. */
const chamfer = (distance: (at: Node<'vec2'>) => Node<'float'>, at: Node<'vec2'>, width: number, steepness: number) => {
  const here = distance(at)
  const step = 0.003
  const gradient = vec2(distance(at.add(vec2(step, 0))).sub(here), distance(at.add(vec2(0, step))).sub(here)).div(step)
  const band = here.smoothstep(-width, -width * 0.75)
  return {
    band,
    distance: here,
    slope: gradient.mul(band).mul(-steepness),
  }
}
const shade = (distance: Node<'float'>, softness: number) => distance.smoothstep(-softness, softness)
const across = (point: Node<'vec2'>) => vec2(point.y.negate(), point.x).div(point.length().max(0.001))
/** A skeletonized watch movement under a tube of sapphire crystal. Perlage, two trains of wheels, balances, hairsprings and bridges sit at real depths, so they slide against each other when the viewer moves. The train advances five beats per second. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.8)
    this.name = knotData.id
    const knot = knotChart()
    const {near, viewLocal, facing} = knot
    const inward = refractedView(knot, 1.77)
    const at = (depth: number) => chartAtDepth(knot, inward, depth).chart.mul(wheelCount)
    const pixel = knot.pixel.div(knotCell).mul(0.7)
    const cover = (distance: Node<'float'>) => inkFill(distance, pixel)
    // One escapement drives everything: a quick step, a tiny recoil, then rest until the next beat.
    const beats = time.mul(beatsPerSecond)
    const beat = beats.fract()
    const turn = beats.floor().add(beat.smoothstep(0, 0.3)).add(beat.mul(TAU * 2.5).sin().mul(beat.mul(-9).exp()).mul(0.12)).mul(0.5)
    const swing = beats.mul(TAU / 2).sin().mul(near.mul(-0.7).add(2.6))
    const wheelsAt = (point: Node<'vec2'>) => greatWheels(point, turn)
    const smallAt = (point: Node<'vec2'>) => smallWheels(point, turn.mul(2))
    const balanceAt = (point: Node<'vec2'>) => balanceWheels(point, swing)
    // Main plate with perlage: overlapping rows of tiny circular polishing marks.
    const plateAt = at(0.056)
    const pearl = plateAt.mul(vec2(11, 11))
    const row = pearl.y.floor()
    const pearlPoint = vec2(pearl.x.add(row.mul(0.5)), pearl.y).fract().sub(0.5)
    const pearlRing = pearlPoint.length().mul(46).sin().mul(near)
    const plate: Finish = {
      color: mix(pigment(262, 40, 12), pigment(250, 22, 42), pearlPoint.length().smoothstep(0.62, 0.1)),
      grain: across(pearlPoint).mul(0.75),
      light: vec3(0),
      metal: float(1),
      roughness: pearlRing.mul(0.05).add(0.36),
      slope: pearlPoint.mul(0.42),
    }
    const plateShade = shade(greatWheels(plateAt.add(vec2(0.045, 0.06)), turn), 0.05).mul(shade(bridges(plateAt.add(vec2(0.08, 0.11))), 0.1)).mul(0.86).add(0.14)
    plate.color = plate.color.mul(plateShade)
    // Gilded great wheels with sunray brushing.
    const wheelAt = at(0.036)
    const wheel = chamfer(wheelsAt, wheelAt, 0.014, 0.75)
    const wheelPoint = wheelAt.fract().sub(0.5)
    const wheelRadius = wheelPoint.length()
    const wheelRim = wheelRadius.sub(0.418).abs().smoothstep(0.004, 0.008)
    const wheelShade = shade(smallWheels(wheelAt.add(vec2(0.03, 0.04)), turn.mul(2)), 0.03)
      .mul(shade(balanceWheels(wheelAt.add(vec2(0.045, 0.06)), swing), 0.04))
      .mul(shade(bridges(wheelAt.add(vec2(0.05, 0.07))), 0.06)).mul(0.8).add(0.2)
    const gilt = mix(pigment(74, 88, 66), pigment(84, 92, 80), wheelRadius.mul(120).sin().mul(0.5).add(0.5).mul(0.5))
    let finish = layOver(plate, {
      color: gilt.mul(wheelShade).mul(1.15).mul(wheelRim.mul(0.45).add(0.55)),
      grain: across(wheelPoint).mul(wheel.band.oneMinus()).mul(0.9),
      light: vec3(0),
      metal: float(1),
      roughness: mix(float(0.3), float(0.1), wheel.band),
      slope: wheel.slope,
    }, cover(wheel.distance))
    // Black-polished steel wheels above them.
    const smallPosition = at(0.025)
    const small = chamfer(smallAt, smallPosition, 0.01, 0.8)
    const smallPoint = gapAt(smallPosition).point
    const smallShade = shade(bridges(smallPosition.add(vec2(0.03, 0.045))), 0.04).mul(0.75).add(0.25)
    finish = layOver(finish, {
      color: pigment(255, 12, 80).mul(smallShade),
      grain: smallPoint.div(smallPoint.length().max(0.001)).mul(small.band.oneMinus()).mul(0.8),
      light: vec3(0),
      metal: float(1),
      roughness: mix(float(0.24), float(0.08), small.band),
      slope: small.slope,
    }, cover(small.distance))
    // Balance wheels in rose gold, with blued hairsprings below.
    const springPosition = at(0.024)
    finish = layOver(finish, {
      color: pigment(262, 95, 48),
      grain: vec2(0),
      light: pigment(262, 100, 40).mul(0.05),
      metal: float(1),
      roughness: float(0.2),
      slope: vec2(0),
    }, cover(hairsprings(springPosition, swing)))
    const balancePosition = at(0.018)
    const balance = chamfer(balanceAt, balancePosition, 0.012, 0.8)
    const balancePoint = gapAt(balancePosition).point
    finish = layOver(finish, {
      color: pigment(45, 75, 72),
      grain: across(balancePoint).mul(0.6),
      light: vec3(0),
      metal: float(1),
      roughness: mix(float(0.22), float(0.07), balance.band),
      slope: balance.slope,
    }, cover(balance.distance))
    // Rhodium bridges with Geneva stripes and wide hand-polished chamfers.
    const bridgePosition = at(0.01)
    const bridge = chamfer(bridges, bridgePosition, 0.02, 0.95)
    const stripe = bridgePosition.x.add(bridgePosition.y).mul(9).fract().sub(0.5)
    finish = layOver(finish, {
      color: mix(pigment(250, 10, 64), pigment(80, 45, 92), bridge.band),
      grain: vec2(Math.SQRT1_2, -Math.SQRT1_2).mul(bridge.band.oneMinus()).mul(0.8),
      light: vec3(0),
      metal: float(1),
      roughness: mix(float(0.27), float(0.05), bridge.band),
      slope: bridge.slope.add(vec2(stripe).mul(bridge.band.oneMinus()).mul(0.3)),
    }, cover(bridge.distance))
    // Thermally blued screws, each stopped at its own angle.
    const screw = screwAt(bridgePosition)
    const screwRadius = screw.point.length()
    const screwAngle = screw.hash.x.mul(Math.PI)
    const slot = screw.point.dot(vec2(screwAngle.sin().negate(), screwAngle.cos())).abs().sub(0.0065)
    finish = layOver(finish, {
      color: mix(pigment(262, 100, 45), vec3(0.004), cover(slot)),
      grain: across(screw.point).mul(0.7),
      light: vec3(0),
      metal: float(1),
      roughness: float(0.16),
      slope: screw.point.mul(screwRadius.smoothstep(0.03, 0.042)).mul(16),
    }, cover(screwRadius.sub(0.042)))
    // Synthetic rubies in gold chatons. The stone is a tiny lens, so the glow inside moves against the viewer.
    const jewelPoint = bridgePosition.fract().sub(0.5)
    const jewelRadius = jewelPoint.length()
    finish = layOver(finish, {
      color: pigment(80, 95, 78),
      grain: vec2(0),
      light: vec3(0),
      metal: float(1),
      roughness: float(0.09),
      slope: jewelPoint.div(jewelRadius.max(0.001)).mul(jewelRadius.sub(0.072).mul(45)),
    }, cover(jewelRadius.sub(0.086)))
    const caustic = jewelPoint.add(viewLocal.xy.mul(0.05)).length()
    const ruby = mix(pigment(12, 100, 28), pigment(10, 100, 66), caustic.mul(caustic).mul(-900).exp().mul(0.8).add(jewelRadius.smoothstep(0.02, 0.06).mul(0.35)))
    finish = layOver(finish, {
      color: ruby.mul(0.35),
      grain: vec2(0),
      light: ruby.mul(beat.mul(-5).exp().mul(0.35).add(0.6)),
      metal: float(0),
      roughness: float(0.04),
      slope: jewelPoint.mul(9),
    }, cover(jewelRadius.sub(0.058)))
    finish = layOver(finish, {
      color: pigment(250, 8, 85),
      grain: vec2(0),
      light: vec3(0),
      metal: float(1),
      roughness: float(0.06),
      slope: jewelPoint.mul(50),
    }, cover(jewelRadius.sub(0.0145)))
    // Unresolved finishing settles to a satin average instead of shimmering.
    const resolved = pixel.smoothstep(0.004, 0.024).oneMinus()
    this.colorNode = finish.color
    this.metalnessNode = finish.metal
    this.roughnessNode = finish.roughness.add(resolved.oneMinus().mul(0.16))
    this.anisotropyNode = finish.grain.mul(resolved.mul(0.6).add(0.4))
    this.normalNode = reliefNormal(knot, finish.slope.mul(resolved.mul(0.7).add(0.3)).negate())
    // Sapphire with the violet residual reflex of its anti-reflective coating.
    this.clearcoat = 1
    this.clearcoatRoughness = 0.015
    this.clearcoatNormalNode = normalViewGeometry
    this.emissiveNode = finish.light.add(mix(pigment(290, 100, 45), pigment(240, 100, 60), facing).mul(facing.oneMinus().pow(3)).mul(0.22))
  }
}
