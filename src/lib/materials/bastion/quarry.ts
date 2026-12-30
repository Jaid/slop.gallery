import StableRandom from 'stable-random'

/** the texels along either side */
export const quarrySize = 256
const encode = (value: number) => Math.round(Math.max(0, Math.min(255, 127.5 + value * 127.5)))
/** Four seamless, signed fields for the shader, not a repeating picture of a stone. R: clouds, G: rough split, B: distance into a facet, A: grit. */
export default function quarry() {
  const random = new StableRandom({seed: 'Bastion'})
  const bytes = random.bytes({size: quarrySize * quarrySize * 4})
  // Periodic value noise. A different lattice at each scale, with a rotation that tiles exactly.
  const field = (across: number, rise: number) => {
    const period = across * across + rise * rise
    const values = random.next().bytes({size: period})
    // A step of (across, rise) changes this index by exactly one period and (−rise, across) leaves it alone.
    const at = (i: number, j: number) => values[(i * across + j * rise + period) % period] / 127.5 - 1
    return (u: number, v: number) => {
      const x = u * across - v * rise
      const y = v * across + u * rise
      const i = Math.floor(x)
      const j = Math.floor(y)
      const s = x - i
      const t = y - j
      const a = s * s * (3 - 2 * s)
      const b = t * t * (3 - 2 * t)
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    }
  }
  const cloud = field(7, 3)
  const fold = field(11, -5)
  const chip = field(8, 21)
  const crush = field(39, 14)
  const sand = field(27, -80)
  const grit = field(157, 36)
  const cells = 12
  const sites = random.next().bytes({size: cells * cells * 2})
  for (let i = 0; i < quarrySize * quarrySize; i++) {
    const u = (i % quarrySize + 0.5) / quarrySize
    const v = (Math.floor(i / quarrySize) + 0.5) / quarrySize
    const large = cloud(u, v)
    const middle = chip(u, v)
    const small = crush(u, v)
    const fine = sand(u, v)
    const x = u * cells + large * 0.27
    const y = v * cells + middle * 0.14
    let nearest = Infinity
    let second = Infinity
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
        const index = ((j + cells) % cells * cells + (k + cells) % cells) * 2
        const d = (x - k - 0.15 - sites[index] * 0.7 / 255) ** 2 + (y - j - 0.15 - sites[index + 1] * 0.7 / 255) ** 2
        second = Math.min(second, Math.max(nearest, d))
        nearest = Math.min(nearest, d)
      }
    }
    const powder = grit(u, v)
    bytes[i * 4] = encode(large * 0.81 + small * 0.09)
    bytes[i * 4 + 1] = encode(fold(u, v) * 0.61 + middle * 0.42 + small * 0.29 + fine * 0.22 + powder * 0.16)
    bytes[i * 4 + 2] = encode((second - nearest) * 1.65 - 0.54 + small * 0.11)
    bytes[i * 4 + 3] = encode(fine * 0.51 + powder * 0.49 + (bytes[i * 4 + 3] / 127.5 - 1) * 0.39)
  }
  return bytes
}
