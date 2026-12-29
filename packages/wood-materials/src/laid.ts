import type {WoodGraph} from './woodGraph.ts'
import type {Node} from 'three/webgpu'

import {hash, mix, normalWorldGeometry, select, uint, vec3} from 'three/tsl'

import {woodProperty} from './woodGraph.ts'

/** The graph of wood laid piece by piece, as boards or parquet, besides where its joints are. */
export type LaidWoodGraph = WoodGraph & {
  /** how much of a joint between two pieces covers the point, from 0 to 1 */
  joint: Float
}
type Float = Node<'float'>

/** The streams of chance of the piece numbered `id`, each a value from 0 to 1 of its own. They add up as integers, as floats stop holding every whole number at 2²⁴. */
export function pieceRandom(id: Node<'int'>) {
  const piece = id.toUint()
  return (stream: number) => hash(piece.add(uint(stream * 1_048_573)))
}

/** The pieces’ `wood` joined into one surface: the seams’ color where a `joint` covers it, and every piece a little glossier or duller than the next by `sheen`, a value of its own from 0 to 1. */
export function joinPieces(wood: WoodGraph, joint: Float, sheen: Float): LaidWoodGraph {
  const color = mix(wood.color, woodProperty('color.seam', 'color'), joint).toVar('laidColor')
  return {
    ...wood,
    color,
    glow: color.mul(woodProperty('glow', 'color')),
    joint,
    roughness: wood.roughness.add(joint.mul(0.1)).add(sheen.sub(0.5).mul(0.08)).clamp(0.02, 1),
  }
}

/**
 * The world directions pieces run along and lie side by side across on the face being drawn: on floors, ceilings and slopes as the layout’s frame in `wood.boardFrame` tells, on faces within 15° of upright standing or level along the face, as `wood.joints.w` tells, so one material lines every wall of a room, whichever way it faces.
 */
export function laidDirections() {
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
