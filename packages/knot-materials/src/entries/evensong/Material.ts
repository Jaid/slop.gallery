import type {Node, Texture} from 'three/webgpu'

import {float, Fn, mix, modelWorldMatrix, mx_noise_float, positionGeometry, time, vec2, vec3, vec4} from 'three/tsl'

import {cellHash} from '../../candidates/claude_opus/lib/cellHash.ts'
import {chartAcross, knotChart, refractedView} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {inkFill} from '../../lib/atelier.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import {TAU} from '../../lib/TAU.ts'
import knotData from './data.ts'

/** Rose windows along and around the tube. At these counts a window is as wide as it is tall. */
const roseCount = vec2(18, 2)
/** Pot-metal glasses, given as the color white light has after passing through a sheet of ordinary thickness. */
const ruby = pigment(24, 100, 47)
const flame = pigment(45, 100, 62)
const amber = pigment(78, 100, 80)
const emerald = pigment(155, 100, 52)
const sea = pigment(195, 100, 66)
const azure = pigment(240, 100, 62)
const cobalt = pigment(264, 100, 42)
const violet = pigment(305, 100, 45)
const pearl = pigment(90, 60, 94)
type Paint = Node<'vec3'>
/** Folds the plane into `count` equal sectors. `local` is the folded point with x pointing outward. */
const sectors = (point: Node<'vec2'>, count: number) => {
  const step = TAU / count
  const angle = point.y.atan(point.x.add(1e-7))
  const index = angle.div(step).round()
  const rest = angle.sub(index.mul(step))
  const radius = point.length()
  return {
    edge: radius.mul(rest.abs().oneMinus().add(step / 2 - 1).sin()),
    local: vec2(rest.cos(), rest.sin()).mul(radius),
    odd: index.mul(0.5).fract().mul(2).round(),
  }
}
const circle = (point: Node<'vec2'>, x: number, radius: number) => point.sub(vec2(x, 0)).length().sub(radius)
/** A pointed almond between two arcs, lying along x. */
const almond = (point: Node<'vec2'>, x: number, halfLength: number, halfWidth: number) => {
  const arc = (halfLength ** 2 + halfWidth ** 2) / (halfWidth * 2)
  return vec2(point.x.sub(x), point.y.abs().add(arc - halfWidth)).length().sub(arc)
}
/** Signed distance to the gilded tracery that carries the panes, negative inside the metal. Lengths are in window widths. */
const tracery = (position: Node<'vec2'>) => {
  const point = position.fract().sub(0.5)
  const corner = point.abs().oneMinus().sub(0.5)
  const radius = point.length()
  const rim = radius.sub(0.478).abs().sub(0.011)
  const inner = radius.sub(0.2415).abs().sub(0.0065)
  const hub = radius.sub(0.108).abs().sub(0.0045)
  const foil = corner.sub(vec2(0.06, 0)).length().min(corner.sub(vec2(0, 0.06)).length()).sub(0.066).abs().sub(0.005)
  return rim.min(inner).min(hub).min(foil)
}
/**
 * One of 36 rose windows. Returns the glass color in `rgb` and the signed distance to the closest lead came in `a`, negative inside the lead.
 * @param blur half the width over which neighboring panes blend, in window widths
 */
const roseWindow = Fn(([position, blur]: [Node<'vec2'>, Node<'float'>]) => {
  const window = position.floor()
  const point = position.fract().sub(0.5)
  const radius = point.length()
  const identity = cellHash(window, roseCount, 3)
  const scheme = identity.x
  /** Three glaziers worked on the knot, each with their own order of colors. */
  const choose = (first: Paint, second: Paint, third: Paint) => mix(mix(first, second, scheme.step(0.36)), third, scheme.step(0.7))
  const lay = (below: Paint, above: Paint, distance: Node<'float'>) => mix(below, above, inkFill(distance, blur))
  // Diamond quarries fill the ground between the roses. Eight per window keeps the lattice continuous across windows.
  const quarry = vec2(point.x.add(point.y), point.x.sub(point.y)).mul(8)
  // Quarries straddle window borders, so they are identified on the knot-wide diagonal lattice, turned back to axes that repeat.
  const diagonal = quarry.floor().add(vec2(window.x.add(window.y), window.x.sub(window.y)).mul(8))
  const quarryHash = cellHash(vec2(diagonal.x.add(diagonal.y), diagonal.x.sub(diagonal.y)), vec2(288, 32), 7)
  const quarryEdge = quarry.add(0.5).fract().sub(0.5).abs()
  const quarryDistance = quarryEdge.x.min(quarryEdge.y).div(8 * Math.SQRT2)
  const quarryGlass = mix(mix(cobalt, azure, quarryHash.x.mul(0.75)), sea, quarryHash.z.smoothstep(0.86, 0.9).mul(0.6))
  const corner = point.abs().oneMinus().sub(0.5)
  const foil = corner.sub(vec2(0.06, 0)).length().min(corner.sub(vec2(0, 0.06)).length()).sub(0.062)
  let glass: Paint = lay(quarryGlass, choose(ruby, violet, emerald), foil)
  glass = lay(glass, amber, corner.length().sub(0.034))
  const outside = radius.sub(0.478)
  const groundLead = quarryDistance.sub(0.0022).max(foil.negate()).min(corner.length().sub(0.034).abs().sub(0.003)).max(outside.negate())
  // Outer border: beads on a dark ground.
  const beads = sectors(point, 36)
  const bead = circle(beads.local, 0.4505, 0.0165)
  let rose: Paint = lay(choose(ruby, cobalt, violet), choose(amber, pearl, flame), bead)
  // Twelve medallions with a six-petaled flower each.
  const twelve = sectors(point, 12)
  const wheel = radius.sub(0.4285)
  const medallion = circle(twelve.local, 0.34, 0.0855)
  const flower = sectors(twelve.local.sub(vec2(0.34, 0)), 6)
  const petal = almond(flower.local, 0.046, 0.029, 0.0165)
  const field = mix(choose(cobalt, ruby, emerald), choose(cobalt, violet, cobalt), twelve.odd)
  const bloom = mix(choose(amber, amber, flame), choose(flame, pearl, amber), twelve.odd)
  let ring: Paint = mix(choose(ruby, emerald, violet), choose(ruby, sea, ruby), radius.smoothstep(float(0.34).sub(blur), blur.add(0.34)))
  ring = lay(ring, field, medallion)
  ring = lay(ring, bloom, petal)
  ring = lay(ring, choose(pearl, flame, amber), circle(flower.local, 0, 0.0165))
  rose = lay(rose, ring, wheel)
  // Twelve almond petals around the hub.
  const daisy = radius.sub(0.2415)
  const leaf = almond(twelve.local, 0.1755, 0.06, 0.0225)
  let inner: Paint = choose(cobalt, violet, emerald)
  inner = lay(inner, mix(choose(flame, ruby, ruby), choose(amber, flame, amber), twelve.odd), leaf)
  rose = lay(rose, inner, daisy)
  const hub = radius.sub(0.108)
  const six = sectors(point, 6)
  const star = circle(six.local, 0.06, 0.0295)
  let heart: Paint = choose(ruby, cobalt, violet)
  heart = lay(heart, choose(sea, pearl, amber), star)
  heart = lay(heart, choose(amber, ruby, flame), radius.sub(0.026))
  rose = lay(rose, heart, hub)
  const outerBand = bead.abs().sub(0.0028).min(beads.edge.sub(0.0016).max(bead.negate())).max(wheel.negate())
  const ringBand = medallion.abs().sub(0.004)
    .min(petal.abs().sub(0.0026))
    .min(circle(flower.local, 0, 0.0165).abs().sub(0.0026))
    .min(flower.edge.sub(0.0018).max(petal.negate()).max(medallion).max(circle(flower.local, 0, 0.0165).negate()))
    .min(twelve.edge.sub(0.0026).max(medallion.negate()))
    .max(wheel).max(daisy.negate())
  const innerBand = leaf.abs().sub(0.0028).min(twelve.edge.sub(0.002).max(leaf.negate())).max(daisy).max(hub.negate())
  const heartBand = star.abs().sub(0.0028).min(radius.sub(0.026).abs().sub(0.003)).max(hub)
  const roseLead = outerBand.min(ringBand).min(innerBand).min(heartBand).min(wheel.abs().sub(0.0036)).max(outside)
  glass = lay(glass, rose, outside)
  return vec4(glass, groundLead.min(roseLead))
}).setLayout({
  name: 'roseWindow',
  type: 'vec4',
  inputs: [{
    type: 'vec2',
    name: 'position',
  }, {
    type: 'float',
    name: 'blur',
  }],
})
/** The sky behind the windows: a low sun, an ember horizon and the first blue of the night. */
const dusk = (direction: Node<'vec3'>) => {
  const sunBearing = time.mul(0.07)
  const sun = vec3(sunBearing.cos(), 0.16, sunBearing.sin()).normalize()
  const toSun = direction.dot(sun).max(0)
  const height = direction.y
  const horizon = height.mul(2.6).pow(2).negate().exp()
  const blue = mix(pigment(262, 70, 34), pigment(240, 60, 62), height.mul(0.5).add(0.5))
  return blue.mul(0.55)
    .add(pigment(48, 100, 66).mul(horizon).mul(0.75))
    .add(pigment(62, 100, 78).mul(toSun.pow(5)).mul(1.5))
    .add(pigment(85, 100, 92).mul(toSun.pow(48)).mul(7))
}
/** Thirty-six leaded rose windows in gilded stone tracery. Every sight line passes the near glass, the candlelit nave inside the tube and the glass on the far side before it reaches the evening sky, so other windows catch fire with every step around the exhibit. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.8)
    this.name = knotData.id
    const p = positionGeometry
    const knot = knotChart()
    const {chart, near, view, viewLocal, facing} = knot
    const position = chart.mul(roseCount)
    const windowWidth = knot.size.x.div(roseCount.x)
    const blur = knot.pixel.div(windowWidth).mul(0.75)
    const front = roseWindow(position, blur)
    const stone = tracery(position)
    const lead = inkFill(front.w, blur)
    const gilt = inkFill(stone, blur)
    const pane = lead.max(gilt).oneMinus()
    // Hand-blown glass: slow waves, fine cords and trapped seeds of air.
    const waves = mx_noise_float(p.mul(26))
    const cords = chart.y.mul(TAU * 41).add(chart.x.mul(TAU * 23).sin().mul(2.4)).add(waves.mul(5)).sin().mul(0.6)
    const seedCell = position.mul(26)
    const seedHash = cellHash(seedCell.floor(), roseCount.mul(26), 11)
    const seedDistance = seedCell.fract().sub(seedHash.xy.mul(0.5).add(0.25)).length()
    const seedRadius = seedHash.z.mul(0.13).add(0.03)
    const seedVisible = seedHash.z.step(0.62).mul(near)
    const seed = inkFill(seedDistance.sub(seedRadius), blur.mul(26)).mul(seedVisible)
    const thickness = waves.mul(0.35).add(cords.mul(0.22)).add(1).sub(seed.mul(0.35)).max(0.4).mul(1.2)
    const glass = front.xyz.max(0.002).pow(vec3(thickness))
    // Sight line through the nave to the windows on the opposite side.
    const inward = refractedView(knot)
    const across = chartAcross(knot, inward)
    const opposite = roseWindow(across.chart.mul(roseCount), float(0.05))
    const oppositeOpen = opposite.w.smoothstep(-0.03, 0.02).mul(tracery(across.chart.mul(roseCount)).smoothstep(-0.03, 0.02))
    const sky = dusk(view.negate().transformDirection(modelWorldMatrix))
    const daylight = sky.mul(mix(opposite.xyz, vec3(1), 0.45)).mul(oppositeOpen)
    // One candelabrum per window, breathing in its own rhythm, and the evening bell rolling along the nave.
    const candleHash = cellHash(position.floor(), roseCount, 5)
    const flicker = mx_noise_float(vec3(time.mul(2.3), candleHash.x.mul(40), 0)).mul(0.22).add(mx_noise_float(vec3(time.mul(7), candleHash.y.mul(40), 4)).mul(0.08)).add(1)
    const middle = position.fract().sub(0.5).sub(viewLocal.xy.mul(0.13))
    const candle = middle.dot(middle).mul(-7).exp()
    const bellPhase = chart.x.mul(2).sub(time.mul(0.11)).add(candleHash.z.mul(0.02)).fract().sub(0.5)
    const bell = bellPhase.mul(TAU).cos().mul(0.5).add(0.5).pow(24)
    const welcome = near.mul(0.5).add(0.62)
    const candlelight = pigment(72, 100, 84).mul(candle.mul(1.25).add(0.05)).mul(flicker).mul(welcome).mul(bell.mul(1.3).add(1))
    const lightThroughPane = glass.mul(daylight.mul(1.45).add(candlelight))
    // Light spilling around the cames softens them from afar and rims them up close.
    const halo = front.w.div(0.016).max(0).negate().exp()
    const relief = front.w.negate().div(0.0034).clamp(0, 1).sqrt().mul(0.0011)
      .add(stone.negate().div(0.011).clamp(0, 1).sqrt().mul(0.0034))
      .add(waves.mul(0.0016).add(cords.mul(0.0005)).add(seed.mul(0.0004)).mul(pane))
    const patina = mx_noise_float(p.mul(60)).mul(0.5).add(0.5)
    const metal = mix(mix(pigment(250, 12, 13), pigment(230, 10, 27), patina), mix(pigment(70, 90, 58), pigment(84, 95, 78), patina), gilt)
    this.colorNode = mix(metal, glass.mul(0.015), pane)
    this.metalnessNode = pane.oneMinus()
    this.roughnessNode = mix(mix(float(0.46), patina.mul(0.16).add(0.2), gilt), waves.mul(0.03).add(0.07), pane)
    this.normalNode = proceduralNormal(relief, 1)
    this.ior = 1.52
    this.specularIntensityNode = pane.mul(-0.7).add(1)
    this.clearcoatNode = pane.mul(0.5)
    this.clearcoatRoughness = 0.03
    const giltGlow = pigment(66, 100, 60).mul(gilt).mul(candle.mul(0.1).add(facing.oneMinus().pow(3).mul(0.22)).add(bell.mul(0.22)))
    this.emissiveNode = lightThroughPane.mul(pane).mul(halo.mul(-0.25).add(1))
      .add(lightThroughPane.mul(lead.mul(gilt.oneMinus())).mul(0.05))
      .add(glass.mul(seed).mul(0.5).mul(pane))
      .add(giltGlow)
  }
}
