import type {LaidWoodGraph} from './laid.ts'
import type {WoodMarks} from './marks.ts'
import type {Node} from 'three/webgpu'

import {visibleDetail} from 'material-graph-kit'
import {cameraViewMatrix, clamp, float, hash, max, mix, mx_noise_float, normalWorldGeometry, positionWorld, select, vec2, vec3, vec4} from 'three/tsl'

import {joinPieces, laidDirections, pieceRandom} from './laid.ts'
import {sawnFace} from './sawing.ts'
import {createWoodGraph, woodProperty} from './woodGraph.ts'

type Float = Node<'float'>

/** Pixel-filtered coverage of a band of half-width `halfWidth` round where `d` (meters) is 0; bands thinner than a pixel fade to their average instead of crawling. */
const band = (d: Float, halfWidth: Float) => {
  const width = d.fwidth().max(0.00001)
  return clamp(float(0.5).sub(d.abs().sub(halfWidth).div(width)), 0, 1).mul(halfWidth.mul(2).div(width).min(1))
}
/**
 * Builds the graph of boards laid in staggered courses, mapped by world position so separate meshes continue each other’s joints and grain, from the layout in the `wood` uniforms (see `WoodUniforms.setBoards`).
 *
 * Every board is sawn from a log of its own, and every course has a board length and an offset of its own, unless its boards run unbroken, like a wall’s lining. Joints are filtered against the pixel footprint and the eased edges flatten in the distance, so long floors stay calm at grazing angles; faces pointing up and down both read correctly, which lets one material floor and ceil a room, and upright faces lay the boards upright or level along themselves, which lets it line the walls too.
 */
export function createBoardsGraph(marks?: WoodMarks): LaidWoodGraph {
  const boards = woodProperty('boards', 'vec4')
  const joints = woodProperty('joints', 'vec4')
  const {along: alongAxis, across: acrossAxis, upright} = laidDirections()
  const a = positionWorld.dot(alongAxis).toVar('boardAlong')
  const b = positionWorld.dot(acrossAxis).toVar('boardAcross')
  // Unbroken boards run on without butt joints.
  const broken = joints.z.oneMinus()
  const width = boards.x
  const [shortest, longest, bevel] = [boards.y, boards.z, boards.w]
  const offset = joints.y
  const courseCoordinate = b.div(width)
  const course = courseCoordinate.floor().toVar('boardCourse')
  const v = courseCoordinate.fract().sub(0.5).mul(width).toVar('boardV')
  const courseLength = mix(shortest, longest, hash(course.add(offset))).toVar('boardLength')
  const shifted = a.add(hash(course.add(offset).add(104_729)).mul(longest))
  const boardCoordinate = shifted.div(courseLength)
  const u = select(joints.z.greaterThan(0.5), a, boardCoordinate.fract().sub(0.5).mul(courseLength)).toVar('boardU')
  const random = pieceRandom(course.toInt().mul(4099).add(boardCoordinate.floor().mul(broken).toInt()).add(offset.toInt().mul(3)))
  const footprint = max(a.fwidth(), b.fwidth()).toVar('boardFootprint')
  // Distance to the nearest joint: long edges between courses, butt joints between boards, which are tighter.
  const halfWidth = width.mul(0.5)
  const halfLength = courseLength.mul(0.5)
  const joint = max(band(halfWidth.sub(v.abs()), joints.x), band(halfLength.sub(u.abs()), joints.x).mul(broken.mul(0.85))).toVar('boardJoint')
  // Eased edges tilt the normal toward each joint; they flatten before they shrink below a few pixels.
  const easing = visibleDetail(footprint, bevel.mul(2))
  const tiltV = v.sign().mul(v.abs().smoothstep(halfWidth.sub(bevel), halfWidth)).mul(0.45)
  const tiltU = u.sign().mul(u.abs().smoothstep(halfLength.sub(bevel), halfLength)).mul(broken.mul(0.45))
  const worldNormal = normalWorldGeometry.add(acrossAxis.mul(tiltV.mul(easing))).add(alongAxis.mul(tiltU.mul(easing))).normalize()
  // Large, soft patches of sun and wear across the whole surface, a floor’s in world x and z, a wall’s along and across its boards.
  const patches = select(upright, vec2(a, b), positionWorld.xz).mul(0.35)
  const patina = mx_noise_float(vec3(patches, offset.mod(1000))).mul(0.07).add(1)
  const across = v.add(random(9).mul(0.4))
  const wood = createWoodGraph({
    along: u,
    across,
    face: {
      along: u,
      across: v,
    },
    footprint,
    piece: random(5),
    ...sawnFace(u, v, across, random),
  }, {shade: patina}, {
    marks,
    normal: cameraViewMatrix.mul(vec4(worldNormal, 0)).xyz.normalize(),
  })
  return joinPieces(wood, joint, random(8))
}
