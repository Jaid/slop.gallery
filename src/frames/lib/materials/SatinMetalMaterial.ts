import type {Metal} from './FrameMetalMaterial.ts'

import FrameMetalMaterial from './FrameMetalMaterial.ts'
import {burnishedReflectionOutputs} from './GiltMaterial.ts'

/** Worn or brushed metal. Only a polished edge can resolve the room in its reflection; the broad faces reflect the studio alone. */
export default class SatinMetalMaterial extends FrameMetalMaterial {
  constructor(metal: Metal) {
    super({metal})
    this.mrtNode = burnishedReflectionOutputs()
  }
}
