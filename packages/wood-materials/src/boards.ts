import type {WoodGraph} from './woodGraph.ts'
import type {Node} from 'three/webgpu'

import {visibleDetail} from 'material-graph-kit'
import {cameraViewMatrix, clamp, float, hash, max, mix, mx_noise_float, normalWorldGeometry, positionWorld, select, vec2, vec3, vec4} from 'three/tsl'

import {createWoodGraph, woodProperty} from './woodGraph.ts'

/** The graph of wood laid as boards, besides where its joints are. */
export type BoardsGraph = WoodGraph & {
  /** how much of a joint between boards covers the point, from 0 to 1 */
  joint: Float
}
type Float = Node<'float'>

/** Pixel-filtered coverage of a band of half-width `halfWidth` round where `d` (meters) is 0; bands thinner than a pixel fade to their average instead of crawling. */
const band = (d: Float, halfWidth: Float) => {
  const width = d.fwidth().max(0.00001)
  return clamp(float(0.5).sub(d.abs().sub(halfWidth).div(width)), 0, 1).mul(halfWidth.mul(2).div(width).min(1))
}
/**
 * Builds the graph of boards laid in staggered courses, mapped by world position so separate meshes continue each other’s joints and grain, from the layout in the `wood` uniforms (see `WoodUniforms.setBoards`).
 *
 * Every course has its own board length and offset, every board its own piece of the timber, unless the boards run unbroken, like a wall’s lining. Joints are filtered against the pixel footprint and the eased edges flatten in the distance, so long floors stay calm at grazing angles; faces pointing up and down both read correctly, which lets one material floor and ceil a room, and upright faces lay the boards upright or level along themselves, which lets it line the walls too.
 */
export function createBoardsGraph(): BoardsGraph {
  const boards = woodProperty('boards', 'vec4')
  const joints = woodProperty('joints', 'vec4')
  const seamColor = woodProperty('seamColor', 'color')
  const {along: alongAxis, across: acrossAxis, upright} = boardDirections()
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
  const boardId = course.mul(4099).add(boardCoordinate.floor().mul(broken)).add(offset.mul(3))
  // Streams stay below 2²⁴, where floats still hold every integer.
  const random = (stream: number) => hash(boardId.add(stream * 1_048_573))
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
  const wood = createWoodGraph({
    along: u,
    across: v.add(random(9).mul(0.4)),
    piece: random(5),
  }, {shade: patina}, cameraViewMatrix.mul(vec4(worldNormal, 0)).xyz.normalize())
  const color = mix(wood.color, seamColor, joint).toVar('boardColor')
  return {
    ...wood,
    color,
    glow: color.mul(woodProperty('glow', 'color')),
    joint,
    roughness: wood.roughness.add(joint.mul(0.1)).add(random(8).sub(0.5).mul(0.08)).clamp(0.02, 1),
  }
}

/**
 * The world directions boards run along and lie side by side across on the face being drawn: on floors, ceilings and slopes as the layout’s frame in `wood.boardFrame` tells, on faces within 15° of upright standing or level along the face, as `wood.joints.w` tells, so one material lines every wall of a room, whichever way it faces.
 */
function boardDirections() {
  const frame = woodProperty('boardFrame', 'vec4')
  const n = normalWorldGeometry
  const upright = n.y.abs().lessThan(0.25)
  const standing = woodProperty('joints', 'vec4').w.greaterThan(0.5)
  // An upright face’s level direction, which the right hand turns from its normal round y.
  const level = vec3(n.z, 0, n.x.negate()).normalize()
  const up = vec3(0, 1, 0)
  return {
    along: select(upright, select(standing, up, level), vec3(frame.x, 0, frame.y)),
    across: select(upright, select(standing, level, up), vec3(frame.z, 0, frame.w)),
    upright,
  }
}
