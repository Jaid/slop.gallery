import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import corridor, {corridorLandingLantern} from '#src/lib/gallery/corridor.ts'
import {corridorBays, corridorTurnLanterns} from '#src/lib/gallery/corridorHall.ts'

const inRoom = ([x, y, z]: Vec3): Vec3 => [x - corridor.center[0], y - corridor.floorY, z - corridor.center[1]]
const pendant = ([x, y, z]: Vec3, strength: number, range: number) => ({
  position: inRoom([x, y - 0.3, z]),
  strength,
  range,
  tint: hsl.integer(66, 99, 79.5),
})

export default {
  // One short-range, shadowless light under each opal coffer. Lamps are batched and inactive in other rooms unless visible through an opening.
  ...Object.fromEntries(corridorBays.map(({id, kind, lamp}) => [id, {
    position: inRoom(lamp),
    strength: kind === 'meridian' ? 19 : 14,
    range: kind === 'meridian' ? 7.4 : 6.3,
    tint: kind === 'regular' ? 0xFF_EE_D9 : 0xFF_DF_B8,
  } satisfies Lamp])),
  lantern_landing: pendant(corridorLandingLantern.light, 14, 8),
  lantern_turn_north: pendant(corridorTurnLanterns[0].light, 10, 4.8),
  lantern_turn_south: pendant(corridorTurnLanterns[1].light, 12, 4.8),
} satisfies Record<string, Lamp>
