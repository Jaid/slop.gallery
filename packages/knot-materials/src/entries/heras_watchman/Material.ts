import type {Node, Texture} from 'three/webgpu'

import {float, Fn, mix, mx_noise_float, time, vec2, vec3, vec4} from 'three/tsl'

import {cellHash} from '../../candidates/claude_opus/lib/cellHash.ts'
import {knotChart, reliefNormal} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {inkFill} from '../../lib/atelier.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import knotData from './data.ts'

/** Rows of feathers along the tube and feathers around it. The row count must be even, since every other row is shifted by half a feather. */
const featherCount = vec2(44, 5)
/** How many rows one feather reaches across. */
const reach = 2.7
/**
 * Finds the topmost feather at a point given in rows and columns. Feathers lie like roof tiles: each row covers the quills of the next one.
 * Returns the position within the feather as (0–1 from quill to tip, sideways), a random identity and the depth of the shadow cast by the feather above.
 */
const featherAt = Fn(([position]: [Node<'vec2'>]) => {
  const row = position.x.floor()
  let result: Node<'vec4'> = vec4(0.5, 0, 0, 1)
  let covered: Node<'float'> = float(0)
  let shade: Node<'float'> = float(1)
  for (const back of [2, 1, 0]) {
    const index = row.sub(back)
    const shifted = position.y.add(index.mul(0.5).fract())
    const identity = cellHash(vec2(index, shifted.floor()), featherCount, 4)
    const along = position.x.sub(index).add(identity.y.sub(0.5).mul(0.22)).div(reach)
    const side = shifted.fract().sub(0.5).add(identity.z.sub(0.5).mul(0.07))
    // The vane is a rounded paddle that narrows toward the quill.
    const tip = vec2(along.sub(0.66).max(0).mul(1.42), side).length()
    const halfWidth = along.smoothstep(-0.1, 0.62).mul(0.17).add(0.31)
    const outline = tip.sub(halfWidth)
    const inside = outline.lessThan(0).and(covered.lessThan(0.5))
    result = inside.select<'vec4'>(vec4(along, side, identity.x, shade), result)
    covered = inside.select(float(1), covered)
    shade = covered.greaterThan(0.5).select(shade, shade.mul(outline.smoothstep(0, 0.17).mul(0.75).add(0.25)))
  }
  return covered.greaterThan(0.5).select(result, vec4(0.2, 0, 0.5, shade.mul(0.3)))
}).setLayout({
  name: 'featherAt',
  type: 'vec4',
  inputs: [{
    type: 'vec2',
    name: 'position',
  }],
})
type Paint = Node<'vec3'>
/** A peacock’s train wrapped around the knot. Every barb is a grating that shifts its color with the angle, and every eye turns its pupil toward the viewer, widens when approached and blinks when nobody seems to be looking. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 1.25)
    this.name = knotData.id
    const knot = knotChart()
    const {chart, viewLocal, facing, near, eyeDistance} = knot
    const position = chart.mul(featherCount)
    const feather = featherAt(position)
    const along = feather.x
    const side = feather.y
    const identity = feather.z
    const shade = feather.w
    const pixel = knot.pixel.div(0.163)
    // The whole train rattles in slow gusts, the way peacocks shiver their tail feathers.
    const gust = chart.x.mul(3).sub(time.mul(0.16)).mul(TAU).sin().mul(0.5).add(0.5).pow(5)
    const rattle = time.mul(23).add(identity.mul(40)).sin().mul(gust).mul(0.12)
    // Barbs leave the shaft at a steep angle and bend toward the tip.
    const width = side.abs()
    const barbPhase = along.sub(width.mul(0.72)).add(width.mul(width).mul(0.55)).mul(74)
    const resolved = pixel.mul(74 / 1.6).smoothstep(0.22, 0.8).oneMinus()
    const split = mx_noise_float(vec3(barbPhase.mul(0.33), identity.mul(37), side.sign().mul(3))).mul(0.5).add(0.5)
    const barb = barbPhase.fract().sub(0.5).mul(2)
    const barbRidge = barb.mul(barb).oneMinus().mul(resolved).add(resolved.oneMinus().mul(0.67))
    const barbule = barbPhase.mul(1).add(width.mul(300)).sin().mul(resolved).mul(near)
    const shaft = inkFill(width.sub(along.mul(-0.012).add(0.017)), pixel).mul(along.smoothstep(0.9, 0.76))
    // Eye coordinates, centered on the ocellus. The gaze follows the viewer.
    const alert = eyeDistance.smoothstep(1.1, 3.6).oneMinus()
    const blinkClock = time.mul(0.23).add(identity.mul(9)).fract()
    const blink = blinkClock.sub(0.5).abs().smoothstep(0.012, 0.03)
    const open = alert.mul(0.24).add(0.8).mul(blink.mul(0.55).add(0.45))
    const eye = vec2(along.sub(0.71).mul(1.5), side)
    const gaze = viewLocal.xy.mul(vec2(0.075, 0.085)).clamp(-0.07, 0.07)
    const ringAt = (center: Node<'vec2'>, x: number, y: number) => eye.sub(center).div(vec2(x, y)).length().sub(1).mul(Math.min(x, y))
    const lay = (below: Paint, above: Paint, distance: Node<'float'>, fringe = 0.006) => mix(below, above, inkFill(distance.add(split.sub(0.5).mul(fringe * 2)), pixel.add(fringe)))
    const pupilDistance = (() => {
      const point = eye.sub(gaze).div(open)
      // The heart-shaped notch points to the quill.
      const notch = vec2(point.x.add(0.088), point.y).length().sub(0.036)
      return point.div(vec2(0.088, 0.082)).length().sub(1).mul(0.082).max(notch.negate())
    })()
    const irisDistance = ringAt(gaze.mul(0.55), 0.158, 0.137)
    const bronzeDistance = ringAt(gaze.mul(0.2), 0.232, 0.212)
    // Structural color: tilt shortens the optical path, so every hue slides toward blue at shallow angles.
    const tilt = facing.oneMinus().add(rattle).add(side.sign().mul(viewLocal.y).mul(0.22)).add(barbRidge.sub(0.67).mul(0.12))
    const slide = tilt.smoothstep(0.02, 0.85)
    const shift = (front: Paint, middle: Paint, grazing: Paint) => mix(mix(front, middle, slide.smoothstep(0, 0.5)), grazing, slide.smoothstep(0.45, 1))
    const vane = mix(
      shift(pigment(148, 100, 46), pigment(172, 100, 42), pigment(238, 100, 46)),
      shift(pigment(78, 95, 36), pigment(135, 100, 38), pigment(185, 100, 38)),
      along.smoothstep(0.55, 0.2).mul(0.6).add(split.mul(0.2)),
    )
    let plumage: Paint = vane
    plumage = lay(plumage, shift(pigment(98, 100, 66), pigment(125, 100, 56), pigment(180, 100, 52)), ringAt(vec2(0), 0.298, 0.283), 0.018)
    plumage = lay(plumage, shift(pigment(150, 100, 34), pigment(185, 100, 36), pigment(255, 100, 40)), ringAt(vec2(0), 0.264, 0.246), 0.012)
    plumage = lay(plumage, shift(pigment(48, 98, 45), pigment(66, 100, 52), pigment(115, 100, 50)), bronzeDistance, 0.01)
    plumage = lay(plumage, shift(pigment(200, 100, 66), pigment(228, 100, 62), pigment(285, 100, 58)), irisDistance, 0.007)
    plumage = lay(plumage, shift(pigment(275, 100, 21), pigment(295, 100, 27), pigment(330, 100, 34)), pupilDistance, 0.004)
    const ocellus = inkFill(bronzeDistance, pixel.add(0.012))
    const iris = inkFill(irisDistance, pixel.add(0.007))
    const pupil = inkFill(pupilDistance, pixel.add(0.004))
    const gaps = barbRidge.mul(0.75).add(0.25)
    const hood = blink.oneMinus().mul(iris).mul(0.6).oneMinus()
    this.colorNode = mix(plumage.mul(gaps), pigment(80, 40, 82).mul(0.8), shaft).mul(shade.mul(0.85).add(0.15)).mul(hood)
    this.metalnessNode = mix(float(0.82), float(0.1), shaft)
    this.roughnessNode = mix(mix(float(0.38), float(0.27), ocellus), float(0.55), shaft).add(resolved.oneMinus().mul(0.08))
    // Light travels along the barbs, which makes each half of a feather flash separately.
    const barbDirection = vec2(0.62, side.sign().mul(0.78)).normalize()
    this.anisotropyNode = barbDirection.mul(0.75)
    const curl = vec2(along.sub(0.55).mul(0.42), side.mul(1.15))
    const barbSlope = vec2(0.78, side.sign().mul(-0.62)).mul(barb).mul(resolved).mul(0.38)
    this.normalNode = reliefNormal(knot, curl.negate().sub(barbSlope).add(vec2(barbule.mul(0.05), rattle.mul(0.5))))
    this.sheen = 0.35
    this.sheenRoughness = 0.38
    this.sheenNode = plumage.mul(0.5).mul(shade)
    // A wet catchlight and an inner glow that follow the gaze keep the eyes alive in the dark.
    const spark = eye.sub(gaze.mul(1.25)).sub(vec2(-0.012, 0.03)).length()
    const catchlight = spark.mul(spark).mul(-5200).exp().mul(pupil).mul(blink)
    const glow = iris.mul(pupil.oneMinus()).mul(alert.mul(0.3).add(0.12)).add(gust.mul(0.05)).add(0.035)
    this.emissiveNode = plumage.mul(glow).mul(barbRidge).mul(shade).mul(hood).add(pigment(215, 80, 92).mul(catchlight).mul(alert.mul(0.75).add(0.35)))
  }
}
