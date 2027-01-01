import type {LaidWoodGraph} from './laid.ts'
import type {WoodMarks} from './marks.ts'

import {cameraViewMatrix, hash, max, mix, normalWorldGeometry, positionWorld, select, vec2, vec4} from 'three/tsl'

import {endChecks, joinPieces, laidDirections, laidWear, pieceRandom, pixelRate, wornEdges} from './laid.ts'
import {createWoodGraph} from './woodGraph.ts'
import {woodProperty} from './woodProperty.ts'

/**
 * Builds the graph of boards laid in staggered courses, mapped by world position so separate meshes continue each other’s joints and grain, from the layout in the `wood` uniforms (see `WoodUniforms.setBoards`).
 *
 * Every board is sawn from a log of its own, and every course has a board length and an offset of its own, unless its boards run unbroken, like a wall’s lining. Their edges are worn round and some of their ends split as they dried. Joints are filtered against the pixel footprint and the edges flatten in the distance, so long floors stay calm at grazing angles; faces pointing up and down both read correctly, which lets one material floor and ceil a room, and upright faces lay the boards upright or level along themselves, which lets it line the walls too.
 */
export function createBoardsGraph(marks?: WoodMarks): LaidWoodGraph {
  const boards = woodProperty('boards', 'vec4')
  const joints = woodProperty('joints', 'vec4')
  const {along: alongAxis, across: acrossAxis} = laidDirections()
  const a = positionWorld.dot(alongAxis).toVar('boardAlong')
  const b = positionWorld.dot(acrossAxis).toVar('boardAcross')
  // Unbroken boards run on without butt joints.
  const broken = joints.z.oneMinus()
  const width = boards.x
  const [shortest, longest] = [boards.y, boards.z]
  const offset = joints.y
  const courseCoordinate = b.div(width)
  const course = courseCoordinate.floor().toVar('boardCourse')
  const v = courseCoordinate.fract().sub(0.5).mul(width).toVar('boardV')
  const courseLength = mix(shortest, longest, hash(course.add(offset))).toVar('boardLength')
  const shifted = a.add(hash(course.add(offset).add(104_729)).mul(longest))
  const boardCoordinate = shifted.div(courseLength)
  const u = select(joints.z.greaterThan(0.5), a, boardCoordinate.fract().sub(0.5).mul(courseLength)).toVar('boardU')
  const random = pieceRandom(course.toInt().mul(4099).add(boardCoordinate.floor().mul(broken).toInt()).add(offset.toInt().mul(3)))
  const rate = {
    along: pixelRate(alongAxis).toVar('boardAlongRate'),
    across: pixelRate(acrossAxis).toVar('boardAcrossRate'),
  }
  const pixel = {
    along: rate.along.x.abs().add(rate.along.y.abs()).max(1e-6).toVar('boardAlongPixel'),
    across: rate.across.x.abs().add(rate.across.y.abs()).max(1e-6).toVar('boardAcrossPixel'),
  }
  const footprint = max(pixel.along, pixel.across).toVar('boardFootprint')
  const {patina, rough} = laidWear(a, b)
  const inset = courseLength.mul(0.5).sub(u.abs()).toVar('boardInset')
  const {joint: seams, shade, tilts: [tiltAcross, tiltAlong]} = wornEdges([{
    distance: width.mul(0.5).sub(v.abs()),
    pixel: pixel.across,
    side: v,
  }, {
    amount: broken,
    distance: inset,
    pixel: pixel.along,
    side: u,
  }], footprint, rough)
  const checks = endChecks({
    across: v,
    inset,
    pixel: pixel.across,
    rolls: random,
    rough,
    side: u,
    width,
  }).mul(broken)
  const joint = max(seams, checks.mul(0.75)).toVar('boardJoint')
  // No board lies quite flat: each is cupped a little and lists its own way.
  const cup = random(10).sub(0.5).mul(v).mul(0.5).add(random(8).sub(0.5).mul(0.02)).mul(joint.oneMinus())
  const worldNormal = normalWorldGeometry.add(acrossAxis.mul(tiltAcross.add(cup))).add(alongAxis.mul(tiltAlong)).normalize()
  const wood = createWoodGraph({
    along: u,
    across: v,
    piece: random(5),
    place: vec2(a, b),
    rate,
  }, {shade: patina.mul(shade)}, {
    marks,
    normal: cameraViewMatrix.mul(vec4(worldNormal, 0)).xyz.normalize(),
  })
  return joinPieces(wood, joint, rough, random(8))
}
