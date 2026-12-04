import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'

import roundFoot from '#src/lib/gallery/pickups/roundFoot.ts'

/** A round dish with a flat underside, from its foot on the well to the top of its rounded sides. */
export default function roundBase(radius: number, height: number, border: number): Array<PickupShape> {
  const foot = Math.min(0.012, height / 4)
  return [...roundFoot(radius - border, foot), {
    kind: 'cylinder',
    height: height - foot,
    radius,
    border,
    position: [0, (height + foot) / 2, 0],
  }]
}
