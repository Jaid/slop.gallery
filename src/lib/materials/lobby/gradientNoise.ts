import {mulberry32} from 'math/random'

/** As much contrast as the shader’s own noise in space has, whose slices the sheets of this one stand for. */
const contrast = 1.229

/**
 * Sheets of gradient noise for fields that are worked out ahead of time, each with a lattice of its own that wraps around after `columns` by `rows` cells, so whatever is made from them tiles.
 *
 * A sheet takes its place along either side as a share of the tile, in any tile, and averages zero.
 */
export default function gradientNoise(seed: number) {
  const state = mulberry32.create(seed)
  return (columns: number, rows = columns) => {
    const slopes = new Float32Array(columns * rows * 2)
    for (let i = 0; i < slopes.length; i += 2) {
      const angle = mulberry32.sample(state) * Math.PI * 2
      slopes[i] = Math.cos(angle) * contrast
      slopes[i + 1] = Math.sin(angle) * contrast
    }
    return (u: number, v: number) => {
      const x = (u - Math.floor(u)) * columns
      const y = (v - Math.floor(v)) * rows
      // Rounding can carry a share just below 1 up to the far side.
      const left = Math.floor(x) % columns
      const low = Math.floor(y) % rows
      const fx = x - Math.floor(x)
      const fy = y - Math.floor(y)
      const right = left + 1 === columns ? 0 : left + 1
      const high = low + 1 === rows ? 0 : low + 1
      const a = (low * columns + left) * 2
      const b = (low * columns + right) * 2
      const c = (high * columns + left) * 2
      const d = (high * columns + right) * 2
      const s = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
      const t = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
      const under = (slopes[a] * fx + slopes[a + 1] * fy) * (1 - s) + (slopes[b] * (fx - 1) + slopes[b + 1] * fy) * s
      const over = (slopes[c] * fx + slopes[c + 1] * (fy - 1)) * (1 - s) + (slopes[d] * (fx - 1) + slopes[d + 1] * (fy - 1)) * s
      return under * (1 - t) + over * t
    }
  }
}

export const byte = (value: number) => Math.min(255, Math.max(0, Math.round(value)))
/** the byte of a value within ±`range`, with 128 for zero like every slope and offset in these fields */
export const signedByte = (value: number, range: number) => byte(128 + value / range * 127)
