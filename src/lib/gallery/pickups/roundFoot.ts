import type {PickupShape} from './Pickup.ts'

/** Three contact patches across a flat round base. A single broad face can rock or creep where the two triangles of the Exhibition’s ramp meet. The patches stay inside the foot’s outline. */
export default function roundFoot(radius: number, height: number, x = 0, z = 0): Array<PickupShape> {
  return [0, 2 * Math.PI / 3, 4 * Math.PI / 3].map(angle => ({
    kind: 'cylinder',
    position: [x + Math.sin(angle) * radius * 0.63, height / 2, z + Math.cos(angle) * radius * 0.63],
    radius: radius * 0.37,
    height,
    // A small bevel keeps the cylinder contacts stable even on the thin, parallel face of another pickup.
    border: Math.min(0.0015, height / 4),
  }))
}
