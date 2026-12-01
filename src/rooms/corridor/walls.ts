import {corridorWalls} from '#src/lib/gallery/corridor.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'

import {localWalls} from '../lib/walls.ts'

// The structural walls behind the Lodge approach, the cross vaults and the stair to the Sienna. The spring bay looks through the original opening in the east wall.
export default localWalls('corridor', roomOrigins.corridor, corridorWalls, {
  wall_3: ['lodge_window'],
})
