import {mulberry32} from 'math/random'

/** the texels along either side */
export const size = 512

/** Pack a smooth warp, two independent fractal fields and sanding grit. Sum the octaves once, not for each layer on every pixel. */
export default function burnishing() {
  const random = mulberry32.create(1708)
  const values = new Float32Array(size * size)
  const grid = new Float32Array(size * size)
  const data = new Uint8Array(size * size * 4)
  for (const [channel, persistence] of [0, 0.55, 0.75, 0].entries()) {
    values.fill(0)
    let amplitude = 1
    let sum = 0
    for (let cells = channel === 3 ? size : 8; cells <= size && amplitude; cells *= 2) {
      for (let i = 0; i < cells * cells; i++) {
        grid[i] = mulberry32.sample(random) - 0.5
      }
      const step = size / cells
      const fractions = Float32Array.from({length: step}, (_, i) => {
        const t = i / step
        return t * t * (3 - 2 * t)
      })
      for (let y = 0; y < size; y++) {
        const row = Math.floor(y / step) * cells
        const next = (row + cells) % (cells * cells)
        const t = fractions[y % step]
        for (let x = 0; x < size; x++) {
          const i = Math.floor(x / step)
          const j = (i + 1) % cells
          const a = grid[row + i] * (1 - t) + grid[next + i] * t
          const b = grid[row + j] * (1 - t) + grid[next + j] * t
          values[y * size + x] += (a + (b - a) * fractions[x % step]) * amplitude
        }
      }
      sum += amplitude * amplitude
      amplitude *= persistence
    }
    const scale = 210 / Math.sqrt(sum)
    for (let i = 0; i < size * size; i++) {
      data[i * 4 + channel] = Math.round(Math.min(255, Math.max(0, 127.5 + values[i] * scale)))
    }
  }
  return data
}
