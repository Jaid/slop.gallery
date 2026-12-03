import type {PlankLayout} from './planks.ts'
import type {Node} from 'three/webgpu'

import {MeshStandardNodeMaterial} from 'three/webgpu'

import {worldNormalToView} from './filters.ts'
import {plankBoards} from './planks.ts'

/**
 * Matte, oiled boards nailed under a roof or over a gable, see {@link plankBoards}: laid along the layout’s axis in staggered courses across the other horizontal axis, so on a sloping roof they run along its eaves and on a gable square to it they stand upright.
 *
 * `bounce` is the light they get from their surroundings beyond the scene’s lights, which they scatter back in their own color.
 */
export default class BoardedCeilingMaterial extends MeshStandardNodeMaterial {
  constructor(readonly layout: PlankLayout, {roughness = 0.82, bounce}: {
    bounce?: Node<'vec3'>
    roughness?: number
  } = {}) {
    super({
      roughness,
      envMapIntensity: 0.2,
    })
    const boards = plankBoards(layout, roughness)
    this.colorNode = boards.color
    this.roughnessNode = boards.roughness
    this.normalNode = worldNormalToView(boards.normal)
    if (bounce) {
      this.emissiveNode = boards.color.mul(bounce)
    }
  }
}
