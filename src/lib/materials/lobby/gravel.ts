import {mulberry32} from 'math/random'

import packSlopes from '../vesper/packSlopes.ts'
import {byte} from './gradientNoise.ts'

/** the texels along either side */
export const size = 512
/** how many lifts of earth lie one over the other in it, each with the gravel of its own */
export const lifts = 8
/** how far the distance to the edge of a stone is known, in texels */
export const reach = 5
/** the texels of a lift */
const course = size / lifts

/** River gravel in lifts of tamped earth, in every size from sand to walnuts and thickest at the foot of each, where it rolled before the tamper fell. No stone crosses into another lift. Its slopes in red and green, a tone for every stone in blue and how far inside the nearest one a place lies in alpha. */
export default function gravel() {
  const state = mulberry32.create(2207)
  const roll = () => mulberry32.sample(state)
  const heights = new Float32Array(size * size)
  const depths = new Float32Array(size * size).fill(-reach)
  const tones = new Float32Array(size * size).fill(1)
  const wrap = (value: number) => (value % size + size) % size
  const count = 3400
  for (let stone = 0; stone < count; stone++) {
    // The large ones come first, and the small ones fill what is left between them.
    const radius = 1.3 + 13 * (1 - stone / count) ** 11 + roll() * 1.5
    const ratio = 0.55 + roll() * 0.4
    // Tamping lays them flat.
    const angle = (roll() - 0.5) * 0.8
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const corner = 1.7 + roll() * 1.5
    const tone = roll()
    const high = Math.hypot(radius * sin, radius * ratio * cos) + 2
    const lift = Math.floor(roll() * lifts)
    const x = roll() * size
    const y = lift * course + high + roll() ** 2.3 * (course - 2 * high)
    const box = Math.ceil(radius) + reach + 1
    const texels: Array<[index: number, height: number, depth: number]> = []
    let isFree = true
    for (let dy = -box; dy <= box && isFree; dy++) {
      for (let dx = -box; dx <= box; dx++) {
        const px = Math.floor(x) + dx + 0.5 - x
        const py = Math.floor(y) + dy + 0.5 - y
        const u = Math.abs(px * cos + py * sin) / radius
        const v = Math.abs(py * cos - px * sin) / (radius * ratio)
        const q = (u ** corner + v ** corner) ** (1 / corner)
        const depth = (1 - q) * radius * (q > 0 ? Math.hypot(px, py) / (radius * q) : 1)
        if (depth <= -reach) {
          continue
        }
        const index = wrap(Math.floor(y) + dy) * size + wrap(Math.floor(x) + dx)
        if (depth > -1 && depths[index] > -1) {
          isFree = false
          break
        }
        if (depth > depths[index]) {
          texels.push([index, Math.sqrt(Math.max(0, 1 - q * q)) * Math.min(3.4, radius * 0.45), depth])
        }
      }
    }
    if (!isFree) {
      continue
    }
    for (const [index, height, depth] of texels) {
      heights[index] = height
      depths[index] = depth
      tones[index] = tone
    }
  }
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < heights.length; i++) {
    pixels[i * 4 + 2] = byte(tones[i] * 255)
    pixels[i * 4 + 3] = byte(127.5 + Math.min(1, depths[i] / reach) * 127.5)
  }
  packSlopes(heights, pixels, size, 1, 1)
  return pixels
}
