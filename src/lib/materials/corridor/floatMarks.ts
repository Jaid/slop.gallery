import {mulberry32} from 'math/random'

export const size = 512
const wrap = size - 1
const byte = (value: number) => Math.min(255, Math.max(0, Math.round(128 + 127 * value)))

/** The marks of a float rubbed over wet lime: its slopes in red and green, clouds of pigment in blue and cuts, open pores and the lips of the strokes in alpha, all of which average well when filtered down. */
export default function floatMarks() {
  const state = mulberry32.create(631)
  const roll = () => mulberry32.sample(state)
  const field = () => new Float32Array(size * size)
  const cloud = field()
  const sand = field()
  const pits = field()
  // The aggregate, from the clusters down to individual sand grains.
  for (let pitch = 64; pitch >= 1; pitch /= 2) {
    const n = size / pitch
    const lattice = Float32Array.from({length: n * n}, () => roll() * 2 - 1)
    const weight = 0.63 * (pitch / 64) ** 0.51
    for (let y = 0; y < size; y++) {
      const a = Math.floor(y / pitch) * n
      const b = (a + n) % lattice.length
      const v = y / pitch % 1
      const t = v * v * (3 - 2 * v)
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        const left = Math.floor(x / pitch)
        const right = (left + 1) % n
        const u = x / pitch - left
        const s = u * u * (3 - 2 * u)
        const noise = (lattice[a + left] * (1 - s) + lattice[a + right] * s) * (1 - t) + (lattice[b + left] * (1 - s) + lattice[b + right] * s) * t
        cloud[i] += noise * weight
        if (pitch <= 8) {
          sand[i] += noise * 0.31
        }
      }
    }
  }
  // Overlapping arcing passes. One edge digs in, leaving a broken curl of paste with a little hollow just inside it.
  for (let pass = 0; pass < 110; pass++) {
    const x = Math.floor(roll() * size)
    const y = Math.floor(roll() * size)
    const angle = roll() * Math.PI * 2
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const reach = 25 + roll() * 83
    const width = 8 + roll() * 23
    const pressure = 0.35 + roll() * 0.65
    const tone = (roll() - 0.5) * 0.56
    const radius = Math.ceil(reach + width)
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const u = (dx * cos + dy * sin) / reach
        if (Math.abs(u) >= 1) {
          continue
        }
        const i = (y + dy & wrap) * size + (x + dx & wrap)
        const d = dy * cos - dx * sin + u * u * width * 0.8 + sand[i] * 2.5
        if (d < -2 || d > width) {
          continue
        }
        const falloff = (1 - u * u) * pressure
        const lift = falloff * Math.max(0, 1 - Math.abs(d) / 2)
        const brush = falloff * Math.max(0, Math.min(1, d + 1)) * (1 - d / width)
        pits[i] = pits[i] * (1 - brush) + lift * 0.73 - brush * 0.26
        cloud[i] += brush * tone
      }
    }
  }
  const pixels = new Uint8Array(size * size * 4)
  const relief = field()
  for (let i = 0; i < relief.length; i++) {
    // As the float presses harder it buries more of the dark pits.
    const voids = Math.max(0, -sand[i] - 0.47 - cloud[i] * 0.071) * 2.3
    relief[i] = cloud[i] + pits[i] + sand[i] * 0.54 - voids
    pixels[i * 4 + 2] = byte(cloud[i])
    pixels[i * 4 + 3] = byte(pits[i] + sand[i] * 0.6 - voids)
  }
  for (let i = 0; i < relief.length; i++) {
    const x = i & wrap
    const y = i - x
    pixels[i * 4] = byte(relief[y + (x + 1 & wrap)] - relief[y + (x - 1 & wrap)])
    pixels[i * 4 + 1] = byte(relief[(i + size) % relief.length] - relief[(i + relief.length - size) % relief.length])
  }
  return pixels
}
