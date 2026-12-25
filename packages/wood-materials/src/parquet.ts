import type {LaidWoodGraph} from './laid.ts'
import type {WoodMarks} from './marks.ts'
import type {Node} from 'three/webgpu'

import {visibleDetail} from 'material-graph-kit'
import {atan, cameraViewMatrix, clamp, float, Fn, If, max, mix, mx_noise_float, normalWorldGeometry, positionWorld, select, vec2, vec3, vec4} from 'three/tsl'

import {joinPieces, laidDirections, pieceRandom} from './laid.ts'
import {lineNoise, lineStream} from './lineNoise.ts'
import {sawnFace} from './sawing.ts'
import {createWoodGraph, woodProperty} from './woodGraph.ts'
import {parquetPatterns} from './WoodUniforms.ts'

type Float = Node<'float'>

const diagonal = Math.SQRT1_2
/** A whole number per block from its two counts and which way it lies, which repeats only every 1024 by 512 blocks, so a float holds it exactly. */
const blockId = (i: Float, j: Float, turned: Float | number) => i.sub(i.div(1024).floor().mul(1024)).mul(2).add(turned).add(j.sub(j.div(512).floor().mul(512)).mul(2048))
/** Finds the block that covers a point of the pattern, `a` and `b` meters from where it starts: how far along and across from the block’s middle it lies, the block’s id and which way the block lies, 1 if turned, or for chevron 1 rising and −1 falling. Every pattern is a uniform branch of one shader. */
const blockAt = (a: Float, b: Float, width: Float, length: Float, pattern: Float) => Fn(() => {
  const block = vec4(0).toVar()
  If(pattern.lessThan(0.5), () => {
    const row = b.div(width).floor().toVar()
    const column = a.div(length).add(row.mul(0.5).fract()).toVar()
    block.assign(vec4(column.fract().sub(0.5).mul(length), b.div(width).fract().sub(0.5).mul(width), blockId(column.floor(), row, 0), 0))
  }).ElseIf(pattern.lessThan(1.5), () => {
    // Every row of level blocks starts a width further than the one before, and the upright ones fill the steps between.
    const pair = length.mul(2)
    const row = b.div(width).floor().toVar()
    const start = a.sub(row.mul(width)).toVar()
    const repeat = start.div(pair).floor().toVar()
    const along = start.sub(repeat.mul(pair)).toVar()
    const column = a.div(width).floor().toVar()
    const rise = b.sub(column.add(1).mul(width)).toVar()
    const lift = rise.div(pair).floor().toVar()
    const level = vec4(along.sub(length.mul(0.5)), b.sub(row.add(0.5).mul(width)), blockId(row, repeat, 0), 0)
    const upright = vec4(rise.sub(lift.mul(pair)).sub(length.mul(0.5)), a.sub(column.add(0.5).mul(width)), blockId(column, lift, 1), 1)
    block.assign(select(along.lessThan(length), level, upright))
  }).ElseIf(pattern.lessThan(2.5), () => {
    const run = length.mul(diagonal)
    const strip = a.div(run).floor().toVar()
    const x = a.sub(strip.mul(run)).toVar()
    const rising = select(strip.mul(0.5).fract().lessThan(0.25), float(1), float(-1)).toVar()
    // Unfolds the zigzag into straight courses; both halves meet on the same line at each miter.
    const course = b.sub(select(rising.greaterThan(0), x, run.sub(x))).div(width.mul(Math.SQRT2)).toVar()
    const v = course.fract().sub(0.5).mul(width).toVar()
    block.assign(vec4(x.sub(run.mul(0.5)).mul(Math.SQRT2).add(v.mul(rising)), v, blockId(strip, course.floor(), 0), rising))
  }).Else(() => {
    const cell = vec2(a, b).div(length).floor().toVar()
    const local = vec2(a, b).sub(cell.mul(length)).toVar()
    const turned = cell.x.add(cell.y).mul(0.5).fract().greaterThan(0.25).toVar()
    const p = select(turned, local.yx, local).toVar()
    const strip = p.y.div(width).floor().toVar()
    const count = length.div(width).round()
    block.assign(vec4(p.x.sub(length.mul(0.5)), p.y.sub(strip.add(0.5).mul(width)), blockId(cell.x, cell.y.mul(count).add(strip), 0), select(turned, float(1), float(0))))
  })
  return block
})()

/**
 * Builds the graph of parquet, mapped by world position, from the layout in the `wood` uniforms (see `WoodUniforms.setParquet`): herringbone, chevron, basketweave or blocks in running bond, on floors and ceilings as the layout’s angle turns them, and on walls along the wall, so one material floors a room and panels it.
 *
 * Every block is a piece of its own, sawn from its own log, or stands on end and shows its rings as arcs round the pith, their rays running out from it.
 */
export function createParquetGraph(marks?: WoodMarks): LaidWoodGraph {
  const sizes = woodProperty('boards', 'vec4')
  const joints = woodProperty('joints', 'vec4')
  const pattern = woodProperty('pattern', 'vec4')
  const {along: aAxis, across: bAxis} = laidDirections()
  const place = positionWorld.sub(vec3(pattern.z, 0, pattern.w)).toVar('parquetPlace')
  const [width, length, bevel] = [sizes.x, sizes.y, sizes.w]
  const block = blockAt(place.dot(aAxis).toVar(), place.dot(bAxis).toVar(), width, length, pattern.x).toVar('parquetBlock')
  const [u, v, way] = [block.x, block.y, block.w]
  // Both are 0 or 1 and blend rather than `select`, which three writes as branches that each build the whole lookup again.
  const mitered = pattern.x.sub(parquetPatterns.chevron).abs().min(1).oneMinus().toVar('parquetMitered')
  const onEnd = pattern.y
  const along2 = mix(vec2(way.oneMinus(), way), vec2(diagonal, way.mul(diagonal)), mitered)
  const across2 = mix(vec2(way, way.oneMinus()), vec2(way.mul(-diagonal), diagonal), mitered)
  const alongAxis = aAxis.mul(along2.x).add(bAxis.mul(along2.y)).toVar('parquetAlong')
  const acrossAxis = aAxis.mul(across2.x).add(bAxis.mul(across2.y)).toVar('parquetAcross')
  // A chevron’s ends are mitered along the strips.
  const end = mix(u, u.sub(v.mul(way)).mul(diagonal), mitered).toVar('parquetEnd')
  const endAxis = mix(alongAxis, aAxis, mitered)
  const halfEnd = length.mul(mix(float(0.5), float(diagonal / 2), mitered))
  const sideDistance = width.mul(0.5).sub(v.abs())
  const endDistance = halfEnd.sub(end.abs())
  // Taken from the world, as the blocks’ own coordinates jump from one to the next.
  const pixel = (axis: Node<'vec3'>) => positionWorld.dFdx().dot(axis).abs().add(positionWorld.dFdy().dot(axis).abs()).max(1e-6)
  const footprint = max(pixel(aAxis), pixel(bAxis)).toVar('parquetFootprint')
  const seam = (distance: Float, across: Float) => clamp(float(0.5).sub(distance.sub(joints.x).div(across)), 0, 1).mul(joints.x.mul(2).div(across).min(1))
  const joint = max(seam(sideDistance, pixel(acrossAxis)), seam(endDistance, pixel(endAxis))).toVar('parquetJoint')
  const easing = visibleDetail(footprint, bevel.mul(2))
  const tilt = (distance: Float, side: Float) => side.sign().mul(distance.smoothstep(0, bevel).oneMinus()).mul(0.4).mul(easing)
  const worldNormal = normalWorldGeometry.add(acrossAxis.mul(tilt(sideDistance, v))).add(endAxis.mul(tilt(endDistance, end))).normalize()
  const random = pieceRandom(block.z.add(joints.y).toInt())
  const patina = mx_noise_float(vec3(place.dot(aAxis).mul(0.35), place.dot(bAxis).mul(0.35), joints.y.mod(1000))).mul(0.07).add(1)
  const across = v.add(random(9).mul(0.4))
  const sawn = sawnFace(u, v, across, random)
  // On end, a block shows its rings round the pith, which lies on or just off it, the rays running straight out from there.
  const pithAngle = random(3).mul(Math.PI * 2)
  const pithDistance = width.mul(random(4).mul(1.5).add(0.25))
  const out = vec2(u, v).add(vec2(pithAngle.cos(), pithAngle.sin()).mul(pithDistance)).toVar()
  const radius = out.length().toVar()
  const crackAngle = atan(out.y, out.x).toVar()
  const crack = Fn(() => {
    const value = float(0).toVar()
    If(onEnd.greaterThan(0.5), () => {
      // One block in three has dried open along a ray.
      const turn = crackAngle.sub(pithAngle.add(Math.PI)).add(random(2).sub(0.5).mul(0.5)).add(lineNoise(radius.mul(60), lineStream(random(5))).mul(0.03))
      const half = radius.div(width).smoothstep(0.1, 1.2).mul(0.0014)
      const distance = turn.sin().mul(radius).abs().sub(half)
      value.assign(clamp(float(0.5).sub(distance.div(footprint)), 0, 1).mul(half.mul(2).div(footprint).min(1)).mul(turn.cos().step(0)).mul(random(13).step(0.66)))
    })
    return value
  })().toVar('parquetCrack')
  const wood = createWoodGraph({
    along: mix(u, radius, onEnd),
    across: mix(across, crackAngle.mul(pithDistance.add(width.mul(0.5))), onEnd),
    face: {
      along: u,
      across: v,
    },
    footprint,
    piece: random(5),
    growth: mix(sawn.growth, radius.mul(4), onEnd),
    rays: mix(sawn.rays, float(0.6), onEnd),
  }, {
    relief: crack.mul(-0.0015),
    shade: patina.mul(crack.mul(-0.75).add(1)),
  }, {
    marks,
    normal: cameraViewMatrix.mul(vec4(worldNormal, 0)).xyz.normalize(),
  })
  return joinPieces(wood, joint, random(8))
}
