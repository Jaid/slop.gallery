import type {PickupShape} from './Pickup.ts'

/** how many boxes make a disc, whose ends together are the sides of an octagon */
const count = 4
const half = Math.PI / (2 * count)

/**
 * A round body with flat faces, standing on the ground at `x` and `z`, as boxes that cross in its middle and fill an octagon within its outline.
 * Rapier 0.21 takes the faces of a cylinder for squares, so where two overlap only partly, it may push them apart the wrong way for good. It also takes a cylinder for as thick as its radius, however flat it is, so a falling one may pass through something thin before it is checked. Boxes are exact in both.
 */
export default function disc(radius: number, height: number, border: number, x = 0, z = 0) {
  const width = 2 * radius * Math.sin(half)
  const length = 2 * radius * Math.cos(half)
  return Array.from({length: count}, (_, i): PickupShape => ({
    kind: 'box',
    size: [width, height, length],
    position: [x, height / 2, z],
    rotation: [0, 2 * half * i, 0],
    border,
    // Together they weigh as much as the disc, though they overlap.
    density: Math.PI * radius ** 2 / (count * width * length),
  }))
}
