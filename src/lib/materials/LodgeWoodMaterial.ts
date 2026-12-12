import type {WoodGraph} from 'wood-materials'

import hsl from 'okhsl'
import {float, hash, mix, normalWorldGeometry, positionWorld, select, vec3} from 'three/tsl'
import WoodMaterial, {createWoodGraph, woodProperty} from 'wood-materials'

import {woodFinishes} from './woods.ts'

/** how wide a board is */
const boardWidth = 0.25
/** The cedar boards of every lining, built once, so all of them share one pipeline. */
function createCedarGraph(): WoodGraph {
  const normal = normalWorldGeometry
  // Upright faces count their boards along themselves, whichever way they run; the rest, floors, ceilings and chamfers, along x and z at once.
  const upright = normal.y.abs().lessThan(0.25)
  const along = vec3(normal.z, 0, normal.x.negate()).normalize()
  const across = select(upright, positionWorld.dot(along), positionWorld.x.add(positionWorld.z)).toVar('cedarAcross')
  const course = across.div(boardWidth)
  const board = course.fract()
  // Analytically filter fine seams on long, grazing-angle stair walls.
  const footprint = course.fwidth().mul(0.5).max(0.0125)
  const face = mix(board.min(board.oneMinus()).smoothstep(float(0.0275).sub(footprint), float(0.0275).add(footprint)), float(0.945), course.fwidth().smoothstep(0.1, 0.3)).toVar('cedarFace')
  const wood = createWoodGraph({
    along: select(upright, positionWorld.y, positionWorld.x.sub(positionWorld.z)),
    across,
    piece: hash(course.floor().add(70_001)),
  }, {
    relief: face.sub(1).mul(0.0012),
  })
  const color = mix(woodProperty('seamColor', 'color'), wood.color, face).toVar('cedarColor')
  return {
    ...wood,
    color,
    glow: color.mul(woodProperty('glow', 'color')),
  }
}
let shared: WoodGraph | undefined

/** Vertical cedar boards with narrow dark seams, a finish of the shared wood laid in courses of their own. */
export default class LodgeWoodMaterial extends WoodMaterial {
  constructor() {
    shared ??= createCedarGraph()
    super(woodFinishes.cedar, {graph: shared})
    this.wood.seamColor.setHex(hsl.integer(56, 28, 11))
  }
}
