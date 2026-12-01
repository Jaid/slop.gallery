import {corridorWalls} from '#src/lib/gallery/corridor.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'

import {localWalls} from '../lib/walls.ts'

// The Meridian’s east wall carries the Lodge window. The walls round the bay and up the Sienna flight retain their timber lining.
export default localWalls('corridor', roomOrigins.corridor, corridorWalls, {
  wall_3: ['lodge_window'],
})
