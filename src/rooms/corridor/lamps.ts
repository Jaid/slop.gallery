import type {PendantMount} from '#src/lib/gallery/pendants/CeilingProbe.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import corridor, {corridorLandingLantern} from '#src/lib/gallery/corridor.ts'
import {corridorHallLanterns} from '#src/lib/gallery/corridorHall.ts'

/** The source in room coordinates, `below` meters under the lantern body. */
const underLantern = ({light: [x, y, z]}: PendantMount, below = 0.3): Vec3 => [x - corridor.center[0], y - below - corridor.floorY, z - corridor.center[1]]
const lantern = {
  tint: hsl.integer(66, 99, 79.5),
} as const

/** The id of the lamp of the lantern in the hall’s bay `bay`, counted from its north end. */
export const hallLanternId = (bay: number) => `lantern_bay_${bay}`

/** the last of the hall’s bays, at the foot of the flight */
const lastBay = corridorHallLanterns.length - 1

// Every bay of the long hall has its own lantern, which lights its plaster, frames and roof and fades out before the next but one; the dark between them keeps the hall’s rhythm. The lanterns at both ends reach farther: round the elbow along the Lodge’s bay at the north end, and up the flight at the south end.
export default {
  ...Object.fromEntries(corridorHallLanterns.map((mount, bay) => [hallLanternId(bay), {
    ...lantern,
    position: underLantern(mount, 0.25),
    ...bay === 0 ? {
      strength: 14,
      range: 11,
    } : (bay === lastBay ? {
      strength: 18,
      range: 10,
    } : {
      strength: 10,
      range: 9,
    }),
  } satisfies Lamp])),
  lantern_landing: {
    ...lantern,
    position: underLantern(corridorLandingLantern),
    strength: 14,
    range: 8,
  },
} satisfies Record<string, Lamp>
