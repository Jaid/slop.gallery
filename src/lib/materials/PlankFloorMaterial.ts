import type {PlanarReflection} from './PlanarMirrorMaterial.ts'
import type {Boards} from './woods.ts'
import type {BoardsGraph} from 'wood-materials'

import hsl from 'okhsl'
import {max, mx_noise_float, normalWorldGeometry, positionWorld, vec3} from 'three/tsl'
import {woodGraph, woodProperty, WoodUniforms} from 'wood-materials'

import {heightNormal, visibleDetail} from './filters.ts'
import PlanarMirrorMaterial from './PlanarMirrorMaterial.ts'
import {siennaFloorboards} from './woods.ts'

/** How the finish on the boards shades them and how much of the room it mirrors in heavy mode. */
export type PlankFinish = {
  /** the environment’s share of the lighting, by default all of it with the mirror and none without */
  envMapIntensity?: number
  /** the mirror in heavy mode, which the joints and every face but those looking up leave out */
  reflection: Omit<PlanarReflection, 'mask'>
  /** the boards’ roughness with the mirror and without it, in fast mode */
  roughness: {
    matte: number
    mirrored: number
  }
}

/** The satin varnish fills the grain, so the reflection is soft but continuous across a board; without it, the boards turn rougher. */
export const satinVarnish: PlankFinish = {
  roughness: {
    mirrored: 0.5,
    matte: 0.65,
  },
  reflection: {
    strength: 0.025,
    grazingStrength: 0.25,
    loss: 3.2,
  },
}

let rippled: ReturnType<typeof createRipple> | undefined
/** A faint, broad waviness in the finish of every mirroring floor, which bends the mirrored lamps the way a hand-laid floor does. */
function createRipple(boards: BoardsGraph) {
  const footprint = max(positionWorld.x.fwidth(), positionWorld.z.fwidth())
  const seed = woodProperty('joints', 'vec4').y.mod(997)
  const waves = mx_noise_float(vec3(positionWorld.x.mul(2.3), positionWorld.z.mul(2.3), seed))
  return heightNormal(waves.mul(0.0008).mul(visibleDetail(footprint, 0.04)), boards.normal)
}

/**
 * Finished boards (see `createBoardsGraph`) that mirror the room in heavy mode, by default the Sienna’s under a satin varnish.
 *
 * The mirror is continuous across a board and only breaks at the joints, which stay matte. All of them share the boards’ graph, whatever their layout and timber, which live in the `wood` uniforms.
 */
export default class PlankFloorMaterial extends PlanarMirrorMaterial {
  readonly wood = new WoodUniforms

  constructor(readonly boards: Boards = siennaFloorboards, reflections = true, readonly finish: PlankFinish = satinVarnish) {
    const graph = woodGraph('boards') as BoardsGraph
    const roughness = reflections ? finish.roughness.mirrored : finish.roughness.matte
    super(null, {
      color: hsl.integer(0, 0, 100),
      envMapIntensity: finish.envMapIntensity,
      roughness,
      reflection: reflections ? {
        ...finish.reflection,
        mask: graph.joint.oneMinus().mul(normalWorldGeometry.y.step(0.5)),
      } : undefined,
    })
    this.name = boards.timber.title
    this.wood.setBoards(boards.layout)
    this.wood.setFinish({
      timber: boards.timber,
      roughness,
    })
    this.colorNode = graph.color
    this.roughnessNode = graph.roughness
    if (reflections) {
      rippled ??= createRipple(graph)
      this.normalNode = rippled
    } else {
      this.normalNode = graph.normal
    }
  }
}
