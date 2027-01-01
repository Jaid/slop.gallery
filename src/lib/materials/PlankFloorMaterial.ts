import type {Boards} from './woods.ts'
import type {LaidWoodGraph, WoodMarks} from 'wood-materials'

import {max, mx_noise_float, positionWorld, vec3} from 'three/tsl'
import {woodGraph, woodProperty} from 'wood-materials'

import LaidWoodMaterial, {satinVarnish} from './base/LaidWoodMaterial.ts'
import {heightNormal, visibleDetail} from './filters.ts'
import {siennaFloorboards} from './woods.ts'

let rippled: ReturnType<typeof createRipple> | undefined
/** A faint, broad waviness in the finish of every mirroring floor, which bends the mirrored lamps the way a hand-laid floor does. */
function createRipple(boards: LaidWoodGraph) {
  const footprint = max(positionWorld.x.fwidth(), positionWorld.z.fwidth())
  const seed = woodProperty('joints', 'vec4').y.mod(997)
  const waves = mx_noise_float(vec3(positionWorld.x.mul(2.3), positionWorld.z.mul(2.3), seed))
  return heightNormal(waves.mul(0.0008).mul(visibleDetail(footprint, 0.04)), boards.normal)
}

/** Finished boards (see `BoardLayout`) that mirror the room in heavy mode, by default the Sienna’s under a satin varnish. */
export default class PlankFloorMaterial extends LaidWoodMaterial {
  /** `marks` are what the years left on the boards, in a graph of its own; make them once. */
  constructor(readonly boards: Boards = siennaFloorboards, reflections = true, finish = satinVarnish, marks?: WoodMarks) {
    const graph = woodGraph('boards', marks)
    super(graph, boards.timber, reflections, finish)
    this.wood.setBoards(boards.layout)
    if (reflections) {
      this.normalNode = marks ? createRipple(graph) : rippled ??= createRipple(graph)
    }
  }
}
