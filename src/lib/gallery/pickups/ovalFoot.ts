import type {PickupShape} from './Pickup.ts'

/** Three contact patches across a flat base that reaches `radiusX` and `radiusZ` from its middle, which stay inside its outline. A single broad face can rock or creep where two triangles of a welded floor meet, like on the Exhibition’s ramp and all over Moonfall’s crater. */
export default function ovalFoot(radiusX: number, radiusZ: number, height: number, x = 0, z = 0): Array<PickupShape> {
  return [0, 2 * Math.PI / 3, 4 * Math.PI / 3].map(angle => ({
    kind: 'cylinder',
    position: [x + Math.sin(angle) * radiusX * 0.63, height / 2, z + Math.cos(angle) * radiusZ * 0.63],
    radius: Math.min(radiusX, radiusZ) * 0.37,
    height,
    // A small bevel keeps the cylinder contacts stable even on the thin, parallel face of another pickup.
    border: Math.min(0.0015, height / 4),
  }))
}
