import type {PendantMount} from '#src/lib/gallery/pendants/CeilingProbe.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import corridor, {corridorBendLantern, corridorLandingLantern} from '#src/lib/gallery/corridor.ts'

import {meridian, meridianBays} from './lib/meridian.ts'

const underLantern = ({light: [x, y, z]}: PendantMount): Vec3 => [x - corridor.center[0], y - 0.3 - corridor.floorY, z - corridor.center[1]]
const tint = hsl.integer(66, 99, 79.5)

export default {
  ...Object.fromEntries(meridianBays.map(({z, lamp}): [string, Lamp] => [lamp, {
    position: [0, meridian.lampY, z - corridor.center[1]],
    tint: 0xFF_E6_BC,
    strength: lamp === 'hall_window' ? 16 : 20,
    range: 7.2,
  }])),
  lantern_bend: {
    position: underLantern(corridorBendLantern),
    range: 7,
    strength: 14,
    tint,
  },
  lantern_landing: {
    position: underLantern(corridorLandingLantern),
    range: 8,
    strength: 14,
    tint,
  },
} satisfies Record<string, Lamp>
