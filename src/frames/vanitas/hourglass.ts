import type {BufferGeometry} from 'three/webgpu'

import {creased} from '../lib/bodies.ts'
import {ornament} from '../lib/frameGeometry.ts'
import {boundedSmoothPath, pipe, turned} from '../lib/ornaments.ts'

/** the inside of an hourglass one unit high: how wide it is at a height, from its waist up */
const bulb = [[0.016, 0], [0.02, 0.035], [0.07, 0.105], [0.155, 0.2], [0.182, 0.29], [0.165, 0.365], [0.12, 0.405]] as const

/**
 * An hourglass one unit high about the origin, standing along y: the two bulbs as one body of the kind 0, and its stand of two plates and three turned posts of the kind 1. The `uv` of all of it are its own x and y, for a shader to turn it about its waist and to fill it with sand.
 */
export default function hourglass(detail: number) {
  const half = boundedSmoothPath(bulb.map(([r, h]) => [h, r] as const), detail).map(([h, r]) => [r, h] as const)
  const bulbs = turned([...half.toReversed().map(([r, h]) => [r, -h] as const), ...half.slice(1)], 12 * detail).rotateX(-Math.PI / 2)
  const plate = turned([[0, 0.4], [0.25, 0.4], [0.27, 0.418], [0.262, 0.44], [0.275, 0.462], [0.25, 0.492], [0.12, 0.5], [0, 0.5]], 14 * detail)
  const parts: Array<BufferGeometry> = [bulbs]
  for (const side of [1, -1]) {
    parts.push(plate.clone().rotateX(-side * Math.PI / 2))
  }
  plate.dispose()
  for (const [x, z] of [[-0.2, 0.05], [0.2, 0.05], [0, -0.2]]) {
    parts.push(pipe([[x, -0.41, z], [x, -0.3, z], [x, -0.26, z], [x, -0.05, z], [x, 0, z], [x, 0.05, z], [x, 0.26, z], [x, 0.3, z], [x, 0.41, z]], t => {
      const u = Math.abs(t - 0.5) * 2
      return 0.017 + 0.012 * Math.exp(-((u / 0.12) ** 2)) + 0.012 * Math.max(0, u - 0.62) / 0.38
    }, 5 * detail))
  }
  // From here on the coordinates are the front elevation of the whole instrument.
  return parts.map((part, i) => ornament(i ? creased(part) : part, {kind: i ? 1 : 0}))
}
