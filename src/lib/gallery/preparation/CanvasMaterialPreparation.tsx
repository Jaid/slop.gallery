import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'

import Preparation from './base/Preparation.ts'
import {CanvasParts, WorkParts} from './lib/WorkParts.tsx'

/**
 * A canvas material ahead of the first work on it, like an import or the result of a fusion, with what every work shows besides, so the work shows on it from its first frame instead of flat while its pipeline compiles. Works of every size and images of every resolution share that pipeline.
 * Every image has a material of its own, though, which builds its node graphs in the first frame drawing it.
 */
export default class CanvasMaterialPreparation extends Preparation {
  readonly canvasMaterial: CanvasMaterialId

  constructor(key: string, id: string, canvasMaterial: CanvasMaterialId) {
    super(key, id)
    this.canvasMaterial = canvasMaterial
  }

  render() {
    return <>
      <CanvasParts canvasMaterial={this.canvasMaterial} />
      <WorkParts />
    </>
  }
}
