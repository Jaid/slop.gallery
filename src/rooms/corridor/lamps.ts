import type {PendantMount} from '#src/lib/gallery/pendants/CeilingProbe.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import corridor, {corridorLandingLantern} from '#src/lib/gallery/corridor.ts'
import {corridorHallLampIds, corridorHallLanterns} from '#src/lib/gallery/corridorHall.ts'

/** The source in room coordinates, just below the lantern body. */
const underLantern = ({light: [x, y, z]}: PendantMount, below: number): Vec3 => [x - corridor.center[0], y - below - corridor.floorY, z - corridor.center[1]]
const tint = 0xFF_CA_99
// The end lights carry into the elbows, and the window gets a slightly gentler pool.
const strength = {
  lantern_north: 11.5,
  lantern_window: 8.5,
  lantern_south: 13,
} as Partial<Record<typeof corridorHallLampIds[number], number>>

export default {
  ...Object.fromEntries(corridorHallLampIds.map((id, i) => [id, {
    tint,
    position: underLantern(corridorHallLanterns[i], 0.31),
    strength: strength[id] ?? 10,
    range: 11.5,
    decay: 1.84,
  }] satisfies [string, Lamp])),
  lantern_landing: {
    tint: hsl.integer(66, 99, 79.5),
    position: underLantern(corridorLandingLantern, 0.3),
    strength: 14,
    range: 8,
  },
} satisfies Record<string, Lamp>
