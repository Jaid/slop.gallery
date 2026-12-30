import type {RoomWall} from '#src/rooms/base/Room.ts'

import {wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import lowerGallery from '#src/lib/gallery/lowerGallery.ts'

import section from './section.ts'

/** Keep the build of the walls independent of Three materials. The new cornice turns all four corners in one piece. */
export const molding: Partial<RoomWall> = {
  cornice: false,
  baseboardSection: section.base,
}

/** The two portals are centered. Reserve the lintel and an 80 cm jamb on either side, out to the far edge of the sconce (78 cm with today’s spacing). Without this the visitor can hang a picture through a light. */
export const portal: Partial<RoomWall> = {
  ...molding,
  reservations: [
    ...[-1, 1].map(side => ({
      u: side * (lowerGallery.tunnel.width / 2 + 0.4),
      width: 0.8,
      height: lowerGallery.tunnel.height + wallOpeningTrim,
      profile: 'rectangle' as const,
    })),
    {
      u: 0,
      bottom: lowerGallery.tunnel.height,
      width: lowerGallery.tunnel.width,
      height: lowerGallery.tunnel.height + wallOpeningTrim,
      profile: 'rectangle',
    },
  ],
}
