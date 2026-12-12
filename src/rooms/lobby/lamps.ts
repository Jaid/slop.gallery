import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import {lobbyChandeliers} from '#src/lib/gallery/lobbyVault.ts'

/** the ids of the lamps under the vault’s chandeliers, in the order of their offsets, north to south */
export const chandelierLamps = ['chandelier_north', 'chandelier_middle', 'chandelier_south'] as const

// One under each of the vault’s three chandeliers, hung below the hub to reach past the candle ring, which carries it along as it swings. They cast no shadow: a shadowed point light would cost six extra renders of the scene every frame.
// The Oculus sees the chandeliers only through the glazed floor and the Salon only through its thick blue window, which both hide their light almost entirely, so neither keeps them on.
export default Object.fromEntries(chandelierLamps.map((id, i) => [id, {
  position: [0, lobbyChandeliers.lightY, lobbyChandeliers.offsets[i]],
  strength: 7.2,
  tint: hsl.integer(83, 100, 86.6),
  range: 15,
} satisfies Lamp])) satisfies Record<string, Lamp>
