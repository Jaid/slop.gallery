import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, mix, mx_cell_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, positionViewDirection, time, transformNormalToView, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {glints} from '../../lib/glints.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

/** State of the cloth while motifs are sewn onto it, one above the other. */
type Cloth = {
  color: Node<'vec3'>
  /** Unit direction in which the threads run, in metric space. */
  direction: Node<'vec2'>
  gold: Node<'float'>
  /** Height gradient of threads and padding, in metric space. */
  slope: Node<'vec2'>
}
/** One thread per whole number of `coordinate`. `width` is its metric width, from which unresolved threads fade out. */
function threads(coordinate: Node<'float'>, width: Node<'float'> | number, footprint: Node<'float'>) {
  const visible = footprint.div(width).smoothstep(0.2, 0.75).oneMinus()
  const x = coordinate.fract().sub(0.5).mul(2)
  return {
    random: mx_cell_noise_float(vec3(coordinate.floor().add(0.5), 3.5, 7.5)),
    shade: x.mul(x).mul(visible).mul(0.55).oneMinus(),
    slope: x.negate().mul(visible).mul(0.62),
  }
}
function sew(cloth: Cloth, patch: Cloth, mask: Node<'float'>, shadow: Node<'float'>): Cloth {
  return {
    color: mix(cloth.color.mul(shadow.mul(0.5).oneMinus()), patch.color, mask).toVar(),
    direction: mix(cloth.direction, patch.direction, mask).toVar(),
    gold: mix(cloth.gold, patch.gold, mask).toVar(),
    slope: mix(cloth.slope, patch.slope, mask).toVar(),
  }
}
const cover = (distance: Node<'float'>, footprint: Node<'float'>) => distance.smoothstep(footprint.negate(), footprint).oneMinus()
const drop = (distance: Node<'float'>) => distance.max(0).div(0.006).negate().exp()
/** Twisted gold cord, laid along a contour. */
function cord(cloth: Cloth, distance: Node<'float'>, outward: Node<'vec2'>, along: Node<'float'>, footprint: Node<'float'>, presence: Node<'float'>, half = 0.0021): Cloth {
  const across = distance.div(half).clamp(-1, 1)
  const twist = along.div(0.0042).add(across.mul(0.5))
  const strand = threads(twist, 0.0042, footprint)
  const mask = cover(distance.abs().sub(half), footprint).mul(presence)
  return sew(cloth, {
    color: mix(color(hsl.integer(66, 96, 62)), color(hsl.integer(86, 96, 84)), strand.shade),
    direction: vec2(outward.y.negate(), outward.x),
    gold: float(1),
    slope: outward.mul(across.negate().mul(1.1)).add(vec2(outward.y.negate(), outward.x).mul(strand.slope.mul(0.7))),
  }, mask, drop(distance.abs().sub(half)).mul(presence))
}
const peonyGrid = vec2(18, 2)
const peonyCell = vec2(knotLength / 18, knotCircumference / 2)
const whorls = [{
  count: 9,
  reach: 0.172,
}, {
  count: 8,
  reach: 0.142,
}, {
  count: 7,
  reach: 0.11,
}, {
  count: 6,
  reach: 0.078,
}, {
  count: 5,
  reach: 0.048,
}]
/** Peonies in long-and-short stitch with leaves in satin stitch. Every row of petals has its own thread direction, so the bloom relights itself as the viewer moves. */
function peonies(cloth: Cloth, position: Node<'vec2'>, footprint: Node<'float'>, near: Node<'float'>): Cloth {
  const cell = position.div(peonyCell)
  const id = wrapCell(cell.floor(), peonyGrid)
  const random = cellNoiseVec3(vec3(id.add(0.5), 6.5)).toVar()
  const local = cell.fract().sub(0.5).mul(peonyCell).sub(random.xy.sub(0.5).mul(0.05)).toVar()
  const radius = local.length().max(0.00001).toVar()
  const angle = atan(local.y, local.x.add(0.000001)).div(TAU).toVar()
  const spoke = local.div(radius).toVar()
  const breath = time.mul(random.x.mul(0.3).add(0.45)).add(random.y.mul(TAU)).sin().mul(0.018).add(near.mul(0.08)).add(0.9).toVar()
  let result = cloth
  // Leaves
  { const sector = angle.mul(7).add(random.z.mul(5)).toVar()
    const leafRandom = cellNoiseVec3(vec3(sector.floor().mod(7).add(0.5), id.x.add(0.5), id.y.add(20.5)))
    const swing = sector.fract().sub(0.5).mul(TAU / 7)
    const forward = swing.cos().mul(radius).toVar()
    const lateral = swing.sin().mul(radius).toVar()
    const reach = leafRandom.x.mul(0.035).add(0.165)
    const t = forward.sub(0.07).div(reach.sub(0.07)).clamp()
    const half = t.mul(Math.PI).sin().max(0.0001).pow(0.75).mul(0.031)
    const distance = lateral.abs().sub(half).max(forward.sub(reach)).toVar()
    const side = lateral.sign()
    const lateralAxis = vec2(spoke.y.negate(), spoke.x)
    const thread = threads(forward.sub(lateral.abs().mul(0.9)).div(0.0034), 0.0025, footprint)
    const tone = lateral.abs().div(half.max(0.001)).add(thread.random.sub(0.5).mul(0.4)).clamp()
    const direction = spoke.mul(0.74).add(lateralAxis.mul(side).mul(0.67)).normalize()
    const vein = lateral.abs().smoothstep(0.0007, footprint.add(0.0012)).oneMinus()
    result = sew(result, {
      color: mix(mix(color(hsl.integer(155, 88, 20)), color(hsl.integer(135, 72, 48)), tone), color(hsl.integer(100, 75, 72)), vein.mul(0.8)).mul(leafRandom.y.mul(0.35).add(0.75)).mul(thread.shade),
      direction,
      gold: float(0),
      slope: vec2(direction.y.negate(), direction.x).mul(thread.slope).add(lateralAxis.mul(side).mul(-0.28)),
    }, cover(distance, footprint), drop(distance)) }
  const crimson = random.z.step(0.36)
  const ivory = random.z.step(0.72)
  const deep = mix(mix(color(hsl.integer(8, 96, 36)), color(hsl.integer(355, 92, 48)), crimson), color(hsl.integer(28, 78, 70)), ivory)
  const pale = mix(mix(color(hsl.integer(20, 95, 62)), color(hsl.integer(5, 85, 88)), crimson), color(hsl.integer(88, 50, 96)), ivory)
  for (const [index, {count, reach}] of whorls.entries()) {
    const sector = angle.mul(count).add(random.x.mul(6)).add(index * 0.47).toVar()
    const petal = cellNoiseVec3(vec3(sector.floor().mod(count).add(0.5), id.x.add(index * 19 + 0.5), id.y.add(40.5)))
    const swing = sector.fract().sub(0.5).mul(TAU / count).toVar()
    const across = swing.div(Math.PI / count).toVar()
    const ruffle = across.mul(9).add(petal.x.mul(TAU)).cos().mul(0.022)
    const size = breath.mul(reach).mul(petal.y.mul(0.12).add(0.92))
    // Broad, notched petals that round off at their shoulders
    const edge = across.abs().pow(3.2).mul(0.34).oneMinus().add(ruffle).sub(across.div(0.17).pow2().negate().exp().mul(0.07)).mul(size)
    const distance = radius.sub(edge).mul(0.85).max(across.abs().sub(0.985).mul(radius).mul(Math.PI / count)).toVar()
    const t = radius.div(edge).toVar()
    const lines = Math.round(reach * TAU / count / 0.0034)
    const thread = threads(sector.mul(lines), radius.mul(TAU / count / lines), footprint)
    const blend = t.add(thread.random.sub(0.5).mul(0.42))
    const lateralAxis = vec2(spoke.y.negate(), spoke.x)
    const tone = mix(deep, pale, blend.smoothstep(0.42, 1.02)).mul(across.abs().smoothstep(0.55, 1).mul(0.42).oneMinus()).mul(t.smoothstep(0.25, 0.95).mul(0.45).add(0.55))
    const direction = spoke.add(lateralAxis.mul(across).mul(-0.35)).normalize()
    result = sew(result, {
      color: tone.mul(thread.shade),
      direction,
      gold: float(0),
      slope: lateralAxis.mul(thread.slope.sub(across.mul(0.36))).add(spoke.mul(t.smoothstep(0.75, 1).mul(-0.42).add(0.12))),
    }, cover(distance, footprint), drop(distance).mul(0.95))
    if (index === 0 || index === 2) {
      result = cord(result, distance, spoke, angle.mul(TAU).mul(radius), footprint, float(1), index === 0 ? 0.0019 : 0.0013)
    }
  }
  // French knots
  const knotCell = local.div(0.0062)
  const knotLocal = knotCell.fract().sub(0.5).toVar()
  const knotRandom = mx_cell_noise_float(vec3(knotCell.floor().add(0.5), 1.5))
  const heart = radius.sub(0.0205)
  const bead = knotLocal.length().sub(0.47).mul(0.0062)
  return sew(result, {
    color: mix(color(hsl.integer(60, 96, 50)), color(hsl.integer(92, 96, 84)), knotRandom),
    direction: spoke,
    gold: float(0.85),
    slope: knotLocal.mul(-2),
  }, cover(bead, footprint).mul(cover(heart, footprint)), cover(heart, footprint).mul(0.9))
}
const plumGrid = vec2(44, 5)
const plumCell = vec2(knotLength / 44, knotCircumference / 5)
/** Small five-petaled blossoms strewn between the peonies. */
function plums(cloth: Cloth, position: Node<'vec2'>, footprint: Node<'float'>): Cloth {
  const cell = position.div(plumCell)
  const id = wrapCell(cell.floor(), plumGrid)
  const random = cellNoiseVec3(vec3(id.add(0.5), 61.5)).toVar()
  const local = cell.fract().sub(0.5).mul(plumCell).sub(random.xy.sub(0.5).mul(0.07)).toVar()
  const radius = local.length().max(0.00001).toVar()
  const spoke = local.div(radius)
  const sector = atan(local.y, local.x.add(0.000001)).div(TAU).mul(5).add(random.x.mul(5)).toVar()
  const across = sector.fract().sub(0.5).mul(2)
  const present = random.z.step(0.45)
  const edge = across.mul(across).oneMinus().max(0).pow(0.42).mul(0.62).add(0.38).mul(random.y.mul(0.01).add(0.03))
  const distance = radius.sub(edge).add(present.oneMinus()).toVar()
  const thread = threads(sector.mul(11), radius.mul(TAU / 55), footprint)
  const t = radius.div(edge)
  const lateralAxis = vec2(spoke.y.negate(), spoke.x)
  const flower = sew(cloth, {
    color: mix(color(hsl.integer(200, 75, 45)), color(hsl.integer(190, 45, 94)), t.add(thread.random.sub(0.5).mul(0.35)).smoothstep(0.15, 0.85)).mul(thread.shade),
    direction: spoke,
    gold: float(0),
    slope: lateralAxis.mul(thread.slope.sub(across.mul(0.4))),
  }, cover(distance, footprint), drop(distance))
  const heart = radius.sub(0.0055).add(present.oneMinus())
  return sew(flower, {
    color: color(hsl.integer(80, 96, 76)).mul(1),
    direction: spoke,
    gold: float(1),
    slope: local.mul(-190),
  }, cover(heart, footprint), drop(heart))
}
/** Highlight of a bundle of fibers: a band perpendicular to the thread instead of a spot. */
function silk(direction: Node<'vec3'>, sharpness: number) {
  let sum: Node<'float'> = float(0)
  for (const lamp of [vec3(0.35, 0.78, 0.52), vec3(-0.62, 0.28, 0.73), vec3(0.1, -0.35, 0.93)]) {
    const half = lamp.normalize().add(positionViewDirection).normalize()
    sum = sum.add(direction.dot(half).pow2().oneMinus().max(0).pow(sharpness))
  }
  return sum.div(3)
}
/** Embroidery on damask. Every thread has a direction, and all light on the cloth follows from it: petals flare and dim against each other, and the woven ground flips between figure and field. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.75)
    this.name = knotData.id
    const p = positionGeometry
    const {bend, facing, lift, metric, toTangent} = tubeFrame()
    const {near, intimate} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.6).max(0.00002).toVar()
    // Damask: one dye, two weaves at right angles
    const u = metric.x.mul(TAU * 26 / knotLength)
    const v = metric.y.mul(TAU * 3 / knotCircumference)
    const ogee = u.cos().add(v.cos()).toVar()
    const figure = ogee.abs().sub(0.34).mul(u.mul(2).cos().mul(v.mul(2).cos()).mul(0.55).add(ogee.abs().sub(1.2)).add(0.25)).toVar()
    const weave = figure.smoothstep(figure.fwidth().negate(), figure.fwidth()).toVar()
    const warp = threads(metric.y.div(knotCircumference / 288), knotCircumference / 288, footprint)
    const weft = threads(metric.x.div(knotLength / 2530), knotLength / 2530, footprint)
    let cloth: Cloth = {
      color: mix(color(hsl.integer(238, 92, 15)), color(hsl.integer(222, 92, 23)), weave).mul(mix(warp.shade, weft.shade, weave)),
      direction: mix(vec2(1, 0), vec2(0, 1), weave).normalize(),
      gold: float(0),
      slope: mix(vec2(0, warp.slope), vec2(weft.slope, 0), weave).mul(0.7),
    }
    // Gold clouds, couched in parallel cords along the contours of a slow field
    const cloud = mx_noise_float(p.mul(4.2).add(6)).toVar()
    const steep = cloud.fwidth().div(footprint).max(0.4).toVar()
    const uphill = vec2(cloud.dFdx(), cloud.dFdy())
    const metricX = metric.dFdx()
    const metricY = metric.dFdy()
    const determinant = metricX.x.mul(metricY.y).sub(metricX.y.mul(metricY.x))
    const outward = vec2(uphill.x.mul(metricY.y).sub(uphill.y.mul(metricX.y)), uphill.y.mul(metricX.x).sub(uphill.x.mul(metricY.x))).mul(determinant.sign()).add(vec2(1e-12, 0)).normalize()
    // Twist along the dominant axis. Projecting onto the turning contour itself would multiply its curvature by the distance from the UV origin.
    const run = outward.y.abs().greaterThan(outward.x.abs()).select(metric.x.mul(1709 * 0.0042 / knotLength), metric.y.mul(194 * 0.0042 / knotCircumference))
    for (const offset of [-0.0058, 0, 0.0058]) {
      cloth = cord(cloth, cloud.sub(0.06).div(steep).add(offset), outward, run, footprint, float(1), 0.0017)
    }
    cloth = plums(cloth, metric, footprint)
    cloth = peonies(cloth, metric, footprint, near)
    const {color: dyed, direction, gold, slope} = cloth
    const along = direction.normalize().toVar()
    const fuzz = mx_noise_vec3(p.mul(190)).mul(0.07)
    const viewNormal = bend(slope.add(fuzz.xy)).toVar()
    this.normalNode = viewNormal
    this.colorNode = dyed
    this.metalnessNode = gold
    this.roughnessNode = mix(float(0.46), float(0.27), gold)
    this.anisotropyNode = toTangent(along).mul(mix(float(0.82), float(0.4), gold))
    this.sheen = 0.35
    this.sheenRoughness = 0.35
    this.sheenColor.set(hsl.integer(230, 45, 70))
    const threadView = transformNormalToView(lift(along)).normalize().toVar()
    const luster = silk(threadView, 26).mul(facing.mul(0.6).add(0.4)).toVar()
    // A thread of light keeps sewing: it runs through the gold and wakes when you lean in.
    const needle = p.dot(vec3(3.7, 4.9, -2.8)).sub(time.mul(1.1)).sin().mul(0.5).add(0.5).pow(18).mul(near.mul(0.8).add(0.2))
    this.emissiveNode = dyed.mul(luster.mul(0.85).add(0.1))
      .add(dyed.mul(silk(threadView, 140)).mul(0.65))
      .add(color(hsl.integer(78, 100, 80)).mul(gold).mul(needle.mul(0.95).add(glints(viewNormal, 70).mul(0.4))))
      .add(dyed.mul(intimate).mul(0.08))
  }
}
