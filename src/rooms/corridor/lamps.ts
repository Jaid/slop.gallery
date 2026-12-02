import type {PendantMount} from '#src/lib/gallery/pendants/CeilingProbe.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import corridor, {corridorHall, corridorLandingLantern} from '#src/lib/gallery/corridor.ts'

/** The source in room coordinates, just below the glass so it lights the fixture as well as the boards. */
const underLantern = ({light: [x, y, z]}: PendantMount, below: number): Vec3 => [x - corridor.center[0], y - below - corridor.floorY, z - corridor.center[1]]
const tint = hsl.integer(66, 94, 82)
const hallLamp = (id: keyof typeof corridorHall.lanterns, strength = 13, range = 10) => ({
  position: underLantern(corridorHall.lanterns[id], 0.3),
  strength,
  range,
  tint,
})

export default {
  lantern_north: hallLamp('lantern_north'),
  lantern_window: hallLamp('lantern_window', 11, 8),
  lantern_inner: hallLamp('lantern_inner'),
  lantern_middle: hallLamp('lantern_middle', 17, 12),
  lantern_outer: hallLamp('lantern_outer', 17, 12),
  lantern_south: hallLamp('lantern_south', 18, 9),
  lantern_landing: {
    tint: hsl.integer(66, 99, 79.5),
    position: underLantern(corridorLandingLantern, 0.3),
    strength: 14,
    range: 8,
  },
} satisfies Record<string, Lamp>
