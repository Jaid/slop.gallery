import {PreviewParts} from '#component/PlacementPreview'

import Preparation from './base/Preparation.ts'
import {preparedImage, preparedWork, WorkParts} from './lib/WorkParts.tsx'

/** The preview, including its two-line card and a real trip through the wireframe worker, and the work while carried and once it hangs. */
export default class PlacementPreparation extends Preparation {
  render() {
    return <>
      <PreviewParts
        portrait={{
          ...preparedWork,
          source: preparedImage,
          title: 'Preparation',
          creator: 'Slop Gallery',
          year: 2026,
        }}
      />
      <WorkParts />
    </>
  }
}
