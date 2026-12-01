import {corridorWalls} from '#src/lib/gallery/corridor.ts'
import roomOrigins from '#src/lib/gallery/layout.ts'

import {localWalls} from '../lib/walls.ts'

// The structural walls of the turns, the straight hall with its Lodge window and the stair to Sienna.
export default localWalls('corridor', roomOrigins.corridor, corridorWalls, {
  wall_3: ['lodge_window'],
})
