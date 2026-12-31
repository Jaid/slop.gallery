import {mulberry32} from 'math/random'

export const size = 512
/** a channel of a pixel */
export const byte = (value: number) => Math.round(Math.min(255, Math.max(0, value)))

/** The grain of lime, which the plaster reads at several scales for its body, polish and tooth: its slopes in red and green, clouds in blue and grit in alpha. As the slopes come from the pixels themselves, they average away when filtered down. */
export default function mineral() {
  const state = mulberry32.create(372)
  const field = new Float32Array(size * size)
  const lattice = new Float32Array(size * size)
  const grit = new Float32Array(size * size)
  for (let pitch = 128; pitch >= 1; pitch /= 2) {
    const period = size / pitch
    const strength = (pitch / 128) ** 0.3
    for (let i = 0; i < period * period; i++) {
      lattice[i] = mulberry32.sample(state) - 0.5
    }
    for (let y = 0; y < size; y++) {
      const a = Math.floor(y / pitch) * period
      const b = (a + period) % (period * period)
      const v = y % pitch / pitch
      const t = v * v * (3 - 2 * v)
      for (let x = 0; x < size; x++) {
        const l = Math.floor(x / pitch)
        const r = (l + 1) % period
        const u = x % pitch / pitch
        const s = u * u * (3 - 2 * u)
        const value = (lattice[a + l] * (1 - s) + lattice[a + r] * s) * (1 - t) + (lattice[b + l] * (1 - s) + lattice[b + r] * s) * t
        const i = y * size + x
        field[i] += strength * value
        if (pitch <= 4) {
          grit[i] += value
        }
      }
    }
  }
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < field.length; i++) {
    const x = i % size
    const dx = field[x === size - 1 ? i + 1 - size : i + 1] - field[x ? i - 1 : i + size - 1]
    const dy = field[(i + size) % field.length] - field[(i - size + field.length) % field.length]
    pixels[i * 4] = byte(128 + dx * 470)
    pixels[i * 4 + 1] = byte(128 + dy * 470)
    pixels[i * 4 + 2] = byte(128 + field[i] * 116)
    pixels[i * 4 + 3] = byte(128 + grit[i] * 113)
  }
  return pixels
}
