import {mulberry32} from 'math/random'

/** the texels along either side of the wear and across the stock */
export const size = 512
/** the texels of the stock from the pith outward */
export const stockHeight = size * 2
const byte = (value: number) => Math.round(Math.max(0, Math.min(255, value * 255)))
/** Oak from two sections through a log, for its boards to be cut from: the years and their slope by their distance from the pith in red and green, the open vessels and their slope along the fibers in blue and alpha. */
export function oakStock() {
  const state = mulberry32.create(1109)
  const roll = () => mulberry32.sample(state)
  const field = (x: number, y: number) => noise(roll, stockHeight, x, y)
  const drift = field(64, 32)
  const ripple = field(16, 8)
  const silk = field(32, 2)
  const pores = field(8, 1)
  const grain = field(128, 1)
  const data = new Uint8Array(size * stockHeight * 4)
  // Runs of good years and lean ones. The ring-porous early wood has a ragged dark edge and gives way to a pale, denser ribbon.
  const years = 64
  const weights = Array.from({length: years}, (_, i) => 0.52 + roll() * 0.96 + 0.23 * Math.sin(i * 0.81))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const profile = new Float32Array(stockHeight)
  let start = 0
  for (const weight of weights) {
    const end = start + weight / total * stockHeight
    const density = roll() * 0.65 + 0.35
    const tone = 0.52 + (roll() - 0.5) * 0.22
    for (let y = Math.ceil(start); y < end; y++) {
      const age = (y - start) / (end - start)
      const spring = Math.max(0, 1 - Math.abs(age - 0.16) * 6.25)
      profile[y] = tone - density * (0.46 * spring - 0.12 * Math.sin(age * 5 - 1.5))
    }
    start = end
  }
  for (let i = 0; i < size * stockHeight; i++) {
    const radius = Math.floor(i / size) + drift[i] * 8 + ripple[i] * 2.4 + stockHeight
    const year = Math.floor(radius)
    const a = profile[year % stockHeight]
    const band = a + (profile[(year + 1) % stockHeight] - a) * (radius - year)
    const grainy = grain[i] * 0.32 + silk[i] * 0.38 + pores[i] * 0.45 + (roll() - 0.5) * 0.28
    const vessel = Math.max(0, -grainy - 0.17)
    data[i * 4] = byte(band + grainy * 0.53 - vessel * (1.2 - band))
    data[i * 4 + 2] = byte(0.55 + grainy * 0.85 - vessel * 1.65 + ripple[i] * 0.16)
  }
  // Slopes taken here, before any filtering, don’t show the 2×2 quads of pixels that derivatives on the screen come in.
  for (let i = 0; i < data.length; i += 4) {
    const before = (i + data.length - size * 4) % data.length
    const after = (i + size * 4) % data.length
    data[i + 1] = Math.max(0, Math.min(255, 128 + data[before] - data[after]))
    data[i + 3] = Math.max(0, Math.min(255, 128 + data[before + 2] - data[after + 2]))
  }
  return data
}

/** What years of use leave on the floor: the slow wander of the grain in red, patches of worn oil in green, grit and pits in blue and groups of thin, tapering scuffs in alpha. */
export function oakWear() {
  const state = mulberry32.create(767)
  const roll = () => mulberry32.sample(state)
  const data = new Uint8Array(size * size * 4)
  const patina = new Float32Array(size * size)
  const grit = new Float32Array(size * size)
  for (let pitch = 64; pitch >= 1; pitch /= 2) {
    const layer = noise(roll, size, pitch, pitch)
    const strength = 0.73 * (pitch / 64) ** 0.45
    for (let i = 0; i < size * size; i++) {
      if (pitch === 64) {
        data[i * 4] = byte(layer[i] + 0.5)
      }
      patina[i] += layer[i] * strength
      if (pitch <= 8) {
        grit[i] += layer[i] * 0.39
      }
    }
  }
  for (let i = 0; i < size * size; i++) {
    data[i * 4 + 1] = byte(patina[i] + 0.5)
    data[i * 4 + 2] = byte(grit[i] + 0.5)
  }
  for (let mark = 0; mark < 86; mark++) {
    const x = roll() * size
    const y = roll() * size
    const angle = roll() * Math.PI * 2
    const length = 4 + roll() ** 3 * 66
    const bow = (roll() - 0.5) * length * 0.18
    const teeth = 1 + Math.floor(roll() ** 2 * 7)
    for (let tooth = 0; tooth < teeth; tooth++) {
      const pressure = 0.2 + 0.8 * roll()
      const offset = tooth * (0.3 + roll() * 1.8)
      const reach = length * (1 - 0.6 * roll())
      const a = angle + (roll() - 0.5) * 0.095
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      for (let t = -1; t < 1; t += 0.5 / reach) {
        const v = bow * t * t + offset
        const u = x + t * reach * cos - v * sin
        const w = y + t * reach * sin + v * cos
        for (let iy = Math.floor(w); iy <= w + 1; iy++) {
          for (let ix = Math.floor(u); ix <= u + 1; ix++) {
            const index = ((iy + size) % size * size + (ix + size) % size) * 4 + 3
            const cover = (1 - Math.abs(u - ix)) * (1 - Math.abs(w - iy))
            data[index] = Math.max(data[index], byte(cover * pressure * (1 - t * t)))
          }
        }
      }
    }
  }
  return data
}

/** Value noise that repeats, with pitches of its own along and across the grain, which divide the tile. */
function noise(roll: () => number, height: number, along: number, across: number) {
  const columns = size / along
  const lattice = new Float32Array(columns * (height / across))
  const result = new Float32Array(size * height)
  for (let i = 0; i < lattice.length; i++) {
    lattice[i] = roll() - 0.5
  }
  const weights = Float64Array.from({length: along}, (_, i) => {
    const u = i / along
    return u * u * (3 - 2 * u)
  })
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / across) * columns
    const next = (row + columns) % lattice.length
    const v = y / across % 1
    const t = v * v * (3 - 2 * v)
    let i = y * size
    let a = lattice[row] * (1 - t) + lattice[next] * t
    for (let column = 1; column <= columns; column++) {
      const right = column % columns
      const b = lattice[row + right] * (1 - t) + lattice[next + right] * t
      for (let k = 0; k < along; k++) {
        result[i++] = a + (b - a) * weights[k]
      }
      a = b
    }
  }
  return result
}
