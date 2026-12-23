import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {Break, color, float, Fn, If, Loop, mix, mx_noise_float, negateOnBackSide, positionGeometry, struct, time, transformNormalToView, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

const blocks = vec2(104, 12)
/** Edge lengths of one city block in metric units. */
const blockSize = vec2(knotLength / 104, knotCircumference / 12)
/** The knot surface is the sky. Streets lie this far below it. */
const skyline = 0.066
const CityHit = struct({
  distance: 'float',
  normal: 'vec3',
  block: 'vec2',
  roof: 'float',
}, 'CityHit')
type Member = <Type extends 'float' | 'vec2' | 'vec3'>(name: string) => Node<Type>
/** What stands on a block. The three towns of the knot share one height field, so downtown districts swell and fade along the way. */
function building(block: Node<'vec2'>) {
  const id = wrapCell(block, blocks)
  const random = cellNoiseVec3(vec3(id.add(0.5), 3.5))
  const shape = cellNoiseVec3(vec3(id.add(0.5), 17.5))
  const district = id.x.mul(TAU * 5 / 104).add(id.y.mul(TAU / 12).sin()).sin().mul(0.5).add(0.5)
  const park = random.z.step(0.93)
  const height = random.x.pow(1.7).mul(district.mul(0.72).add(0.28)).mul(0.05).add(0.009).mul(park.oneMinus())
  const half = blockSize.mul(shape.xy.mul(0.09).add(0.3))
  return {
    district,
    half,
    height,
    id,
    park,
    podium: height.mul(shape.z.mul(0.45).add(0.45)),
    random,
    shape,
  }
}
/** Walks the block grid along a view ray and intersects a podium and a tower per block. `direction` is metric.xy plus height. */
const march = Fn(([start, direction]: [Node<'vec2'>, Node<'vec3'>]) => {
  const inverse = direction.reciprocal().toVar()
  const forward = direction.sign().toVar()
  const block = start.div(blockSize).floor().toVar()
  const next = block.add(forward.xy.mul(0.5).add(0.5)).mul(blockSize).sub(start).mul(inverse.xy).toVar()
  const stride = blockSize.mul(inverse.xy).abs().toVar()
  const origin = vec3(start, skyline).toVar()
  const distance = float(skyline).mul(inverse.z.negate()).toVar()
  const normal = vec3(0, 0, 1).toVar()
  const hitBlock = start.add(direction.xy.mul(distance)).div(blockSize).floor().toVar()
  const roof = float(0).toVar()
  const box = (center: Node<'vec2'>, half: Node<'vec2'>, top: Node<'float'>) => {
    const a = vec3(center.sub(half), 0).sub(origin).mul(inverse).toVar()
    const b = vec3(center.add(half), top).sub(origin).mul(inverse).toVar()
    const entry = a.min(b).toVar()
    const exit = a.max(b).toVar()
    const near = entry.x.max(entry.y).max(entry.z).toVar()
    If(near.lessThan(exit.x.min(exit.y).min(exit.z)).and(near.lessThan(distance)).and(near.greaterThan(0)).and(top.greaterThan(0.001)), () => {
      distance.assign(near)
      normal.assign(vec3(entry.x.greaterThanEqual(near).select(float(1), float(0)), entry.y.greaterThanEqual(near).select(float(1), float(0)), entry.z.greaterThanEqual(near).select(float(1), float(0))).mul(forward.negate()))
      hitBlock.assign(block)
      roof.assign(top)
    })
  }
  Loop(14, () => {
    const {half, height, podium} = building(block)
    const center = block.add(0.5).mul(blockSize)
    box(center, half, podium)
    box(center, half.mul(0.68), height)
    const leave = next.x.min(next.y)
    If(distance.lessThan(leave), () => {
      Break()
    })
    If(next.x.lessThan(next.y), () => {
      block.x.addAssign(forward.x)
      next.x.addAssign(stride.x)
    }).Else(() => {
      block.y.addAssign(forward.y)
      next.y.addAssign(stride.y)
    })
  })
  return CityHit(distance, normal, hitBlock, roof)
})
function lookDown(start: Node<'vec2'>, direction: Node<'vec3'>) {
  const result = (march(start, direction) as unknown as {toVar: () => {get: Member}}).toVar()
  const distance = result.get<'float'>('distance')
  return {
    distance,
    block: result.get<'vec2'>('block'),
    normal: result.get<'vec3'>('normal'),
    point: vec3(start, skyline).add(direction.mul(distance)),
    roof: result.get<'float'>('roof'),
  }
}
const windowSize = vec2(0.0046, 0.0054)
/** Pixel-filtered coverage of the interval |x| < half in a unit cell. */
function pane(field: Node<'float'>, half: number, footprint: Node<'float'>) {
  return field.abs().smoothstep(footprint.negate().add(half), footprint.add(half)).oneMinus()
}
/** A metropolis at night, ray-marched below the surface. Towers occlude each other with true parallax, windows are rooms with their own lamps, and traffic runs along every street. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.3)
    this.name = knotData.id
    const {along, around, facing, metric, normal, slant} = tubeFrame()
    const {near, intimate} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.6).max(0.00002).toVar()
    // Rays never run flat above the roofs: the city curves away with the tube.
    const lateral = slant.negate()
    const safe = (value: Node<'float'>) => value.abs().lessThan(0.0001).select(float(0.0001), value)
    const direction = vec3(safe(lateral.x), safe(lateral.y), facing.mul(0.84).add(0.16).negate()).normalize().toVar()
    const {block, distance, normal: face, point, roof} = lookDown(metric, direction)
    const {district, half, height, id, park, random, shape} = building(block)
    const altitude = point.z.toVar()
    const top = face.z.step(0.5).toVar()
    const ground = altitude.step(0.0005).oneMinus().toVar()
    const wall = top.oneMinus().toVar()
    const onRoof = top.mul(ground.oneMinus()).toVar()
    const center = block.add(0.5).mul(blockSize)
    const local = point.xy.sub(center).toVar()
    // The pixel footprint grows along slanted rays.
    const pixel = footprint.div(direction.z.abs().max(0.3)).toVar()
    // Each district has its own light: sodium, neon magenta or cold cyan
    const neon = mix(mix(color(hsl.integer(345, 100, 62)), color(hsl.integer(205, 100, 68)), shape.x.step(0.3)), color(hsl.integer(70, 100, 72)), shape.x.step(0.72))
    const sodium = color(hsl.integer(70, 100, 68))
    const cityGlow = mix(sodium, color(hsl.integer(235, 95, 58)), district.smoothstep(0.4, 0.95).mul(0.75)).toVar()
    // Façades
    const wallX = face.x.abs().step(0.5)
    const sideways = mix(local.x, local.y, wallX)
    const windowGrid = vec2(sideways, altitude).div(windowSize).toVar()
    const windowId = windowGrid.floor()
    const windowRandom = cellNoiseVec3(vec3(windowId.add(vec2(face.x.mul(31).add(face.y.mul(57)), 0)).add(0.5), id.x.mul(12).add(id.y).add(0.5))).toVar()
    const windowLocal = windowGrid.fract().sub(0.5).toVar()
    const windowPixel = vec2(pixel).div(windowSize).toVar()
    const resolved = windowPixel.y.smoothstep(0.18, 0.6).oneMinus()
    const glazed = mix(float(0.42), pane(windowLocal.x, 0.33, windowPixel.x).mul(pane(windowLocal.y, 0.34, windowPixel.y)), resolved).toVar()
    // People switch on their lamps when they notice you, and go to bed one by one.
    const evening = time.mul(windowRandom.z.mul(0.05).add(0.02)).add(windowRandom.y.mul(5)).fract()
    const threshold = float(0.62).sub(near.mul(0.12)).sub(intimate.mul(0.14)).sub(random.y.mul(0.16))
    const lit = mix(windowRandom.x.smoothstep(threshold, threshold.add(0.02)), float(0.4), resolved.oneMinus()).mul(evening.step(0.12)).toVar()
    const tv = windowRandom.y.step(0.9).mul(mx_noise_float(vec3(time.mul(5), windowRandom.x.mul(90), 1)).mul(0.5).add(0.75))
    const lamp = mix(mix(color(hsl.integer(65, 100, 72)), color(hsl.integer(88, 85, 88)), windowRandom.z), color(hsl.integer(235, 90, 72)), tv.min(1))
    // The room behind the glass: a lamp near the ceiling, furniture and people below it
    const room = windowLocal.y.add(0.34).mul(1.1).clamp().mul(0.7).add(0.45)
    const furniture = windowLocal.x.sub(windowRandom.y.sub(0.5).mul(0.4)).abs().smoothstep(0.06, 0.11).oneMinus().mul(windowLocal.y.smoothstep(-0.05, 0.02).oneMinus()).mul(intimate).mul(0.72)
    const crown = altitude.sub(roof).add(0.0022).abs().smoothstep(0.0004, pixel.add(0.0008)).oneMinus().mul(float(0.0012).div(pixel.add(0.0004)).min(1)).mul(shape.y.step(0.52))
    const facade = mix(color(hsl.integer(265, 30, 12)), color(hsl.integer(240, 45, 20)), shape.z).toVar()
    const streetLight = altitude.div(-0.011).exp().toVar()
    const wallLight = lamp.mul(glazed).mul(lit).mul(room).mul(furniture.oneMinus()).mul(2.4)
      .add(facade.mul(cityGlow).mul(streetLight).mul(4.2))
      .add(neon.mul(crown).mul(2))
    // Roofs: gravel, machinery, and a red beacon on the tallest towers
    const roofGrid = local.div(0.0072)
    const machine = cellNoiseVec3(vec3(roofGrid.floor().add(0.5), id.x.add(id.y.mul(131)).add(0.5))).x.step(0.7).mul(pixel.smoothstep(0.001, 0.004).oneMinus())
    const parapet = half.mul(0.68).sub(local.abs()).x.min(half.mul(0.68).sub(local.abs()).y).abs().smoothstep(0.0007, pixel.add(0.0012)).oneMinus().mul(float(0.0019).div(pixel.add(0.0007)).min(1))
    const blink = time.mul(shape.x.mul(0.25).add(0.55)).add(random.y).fract().smoothstep(0, 0.3).oneMinus().toVar()
    const tall = height.step(0.034)
    const spot = local.length().toVar()
    const beacon = spot.div(0.0022).pow2().negate().exp().mul(3).add(spot.div(0.009).pow2().negate().exp().mul(0.55)).mul(blink).mul(tall)
    const roofLight = color(hsl.integer(25, 100, 56)).mul(beacon).add(neon.mul(parapet).mul(shape.y.step(0.52)).mul(1.1)).add(facade.mul(cityGlow).mul(0.28))
    // Streets run along the block borders. Two lanes each way: headlights come, taillights go.
    const toBorder = blockSize.mul(0.5).sub(local.abs()).toVar()
    const alongX = toBorder.y.lessThan(toBorder.x).select(float(1), float(0)).toVar()
    const acrossRoad = toBorder.x.min(toBorder.y).toVar()
    const curb = mix(local.x, local.y, alongX).sign().toVar()
    const roadPosition = mix(point.y, point.x, alongX)
    const roadLength = mix(blockSize.y.mul(12), blockSize.x.mul(104), alongX)
    const slots = mix(float(48), float(416), alongX)
    const roadRow = mix(id.x.add(curb.mul(0.5)), id.y.add(curb.mul(0.5)), alongX)
    const roadRandom = cellNoiseVec3(vec3(roadRow.floor().add(0.5), alongX.mul(7).add(curb).add(0.5), 9.5))
    const speed = roadRandom.x.mul(0.5).add(0.55).mul(curb)
    const traffic = roadPosition.div(roadLength).mul(slots).sub(time.mul(speed)).toVar()
    const carRandom = cellNoiseVec3(vec3(traffic.floor().mod(slots).add(0.5), roadRow.floor().add(0.5), curb.add(alongX.mul(5)).add(2.5)))
    const car = vec2(traffic.fract().sub(0.5).mul(0.0172), acrossRoad.sub(0.0042)).toVar()
    const busy = carRandom.x.step(0.42)
    // Lights never shrink below a pixel. They dim instead.
    const glowSize = (size: number) => pixel.mul(1.3).max(size).toVar()
    const beam = glowSize(0.0017)
    const trail = glowSize(0.0021)
    const headlights = vec2(car.x.mul(0.55), car.y).length().div(beam).pow2().negate().exp().mul(float(0.0017).div(beam).pow2())
    const streak = vec2(car.x.sub(curb.mul(0.0035)).mul(0.28), car.y).length().div(trail).pow2().negate().exp().mul(float(0.0021).div(trail).pow2()).mul(0.4)
    const carColor = mix(color(hsl.integer(20, 100, 54)), color(hsl.integer(90, 60, 96)), curb.mul(0.5).add(0.5))
    const asphalt = mix(color(hsl.integer(262, 25, 9)), color(hsl.integer(60, 14, 18)), acrossRoad.smoothstep(0.0075, 0.0085))
    const lampPool = roadPosition.div(mix(blockSize.y, blockSize.x, alongX)).mul(3).fract().sub(0.5).mul(0.023).toVar()
    const pool = vec2(lampPool, acrossRoad.sub(0.0088)).length().div(0.0068).pow2().negate().exp()
    const centerLine = acrossRoad.smoothstep(0.0002, pixel.add(0.0004)).oneMinus().mul(roadPosition.div(roadLength).mul(slots).mul(4).fract().step(0.5))
    // Parks: treetops under lanterns, with one pond of reflected sky
    const foliage = mx_noise_float(vec3(local.mul(260), id.x.add(id.y.mul(17)))).mul(pixel.smoothstep(0.0008, 0.003).oneMinus()).mul(0.5).add(0.5)
    const tree = mix(color(hsl.integer(150, 80, 9)), color(hsl.integer(128, 85, 38)), foliage.pow(1.5))
    const lantern = local.sub(vec2(0.008, -0.006)).length().div(0.006).pow2().negate().exp().add(local.add(vec2(0.011, -0.008)).length().div(0.005).pow2().negate().exp())
    const inPark = park.mul(acrossRoad.smoothstep(0.0095, 0.0105)).toVar()
    const parkLight = tree.mul(color(hsl.integer(75, 95, 80))).mul(lantern.mul(1.7).add(0.28))
    const streetEmission = mix(asphalt.mul(cityGlow).mul(pool.mul(5.5).add(0.75)).add(carColor.mul(headlights.mul(2.1).add(streak)).mul(busy)).add(cityGlow.mul(centerLine).mul(0.25)), parkLight, inPark)
    // Thin smog lit from below, denser along low glancing rays. It also swallows blocks that are too far away to resolve.
    const smog = mx_noise_float(positionGeometry.mul(5).add(vec3(time.mul(0.05), 0, time.mul(-0.03)))).mul(0.5).add(0.5)
    const haze = distance.sub(skyline * 0.5).max(0).mul(-6.5).exp().oneMinus().mul(smog.mul(0.7).add(0.45)).max(pixel.smoothstep(0.0016, 0.006).mul(0.6)).clamp().toVar()
    const light = wallLight.mul(wall).add(roofLight.mul(onRoof)).add(streetEmission.mul(ground))
    this.colorNode = mix(mix(facade.mul(mix(float(0.5), float(0.12), glazed)), facade.mul(machine.mul(0.5).add(0.45)), onRoof), mix(asphalt, tree, inPark), ground).mul(haze.oneMinus()).mul(0.45)
    this.emissiveNode = mix(light, cityGlow.mul(0.16), haze).add(color(hsl.integer(275, 90, 42)).mul(facing.oneMinus().pow(3)).mul(0.22))
    const objectNormal = along.mul(face.x).add(around.mul(face.y)).add(normal.mul(face.z)).normalize()
    this.normalNode = negateOnBackSide(transformNormalToView(objectNormal))
    this.metalness = 0
    this.roughnessNode = mix(float(0.62), float(0.08), wall.mul(glazed).mul(resolved))
    this.specularIntensityNode = mix(float(0.12), float(0.8), wall.mul(glazed))
    this.aoNode = mix(altitude.div(skyline).clamp().mul(0.75).add(0.25), float(1), onRoof)
  }
}
