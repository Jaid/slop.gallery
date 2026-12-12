import type {WoodFinish, WoodGraph} from 'wood-materials'

import {float, hash, modelWorldMatrix, positionWorld, select, vec3, vec4} from 'three/tsl'
import WoodMaterial, {createWoodGraph} from 'wood-materials'

/** The two walls of an opening face opposite ways and need not share an origin. Give both the same depth axis and seed the timber from their common plane, not from either mesh. */
function liningGraph(): WoodGraph {
  const normal = modelWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz
  const depth = normal.mul(select(normal.x.add(normal.z).lessThan(0), float(-1), float(1)))
  const origin = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz
  return createWoodGraph({
    across: positionWorld.dot(depth),
    along: positionWorld.dot(vec3(depth.z, 1, depth.x.negate())),
    piece: hash(origin.dot(depth).mul(100).round().add(8371)),
  })
}
let shared: WoodGraph | undefined

/** Timber bent around a doorway, its grain running up the jambs and over the head without restarting at either casing or between the walls. */
export default class WoodLiningMaterial extends WoodMaterial {
  constructor(finish: WoodFinish) {
    shared ??= liningGraph()
    super(finish, {graph: shared})
  }
}
