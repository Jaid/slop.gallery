import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'

import Preparation from './base/Preparation.ts'
import {FrameParts, WorkParts} from './lib/WorkParts.tsx'

/** A frame ahead of the first work wearing it, hung and carried, with what every work shows besides, so a work arriving in it, like an import or the result of a fusion, shows whole from its first frame. */
export default class FramePreparation extends Preparation {
  readonly frame: PortraitFrame

  constructor(key: string, id: string, frame: PortraitFrame) {
    super(key, id)
    this.frame = frame
  }

  render() {
    return <>
      <FrameParts frame={this.frame} />
      <WorkParts />
    </>
  }
}
