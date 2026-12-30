/** the texels along either side */
export const size = 512

/**
 * One small linear map, sampled at different scales and headings. RG are signed slopes, B the rough ground (including pores and little high, hard grains), A a softer, independent field for pigment and tarnish. All four average toward neutral in the mip chain.
 */
export default function tooth() {
  let state = 54_517
  const random = () => {
    state = Math.imul(state, 1_664_525) + 1_013_904_223 >>> 0
    return state / 0x80_00_00_00 - 1
  }
  const pigment = new Float32Array(size * size)
  const relief = new Float32Array(size * size)
  for (let cells = 4; cells <= size; cells *= 2) {
    const octave = grains(cells, random)
    const weight = (cells / 4) ** -0.5
    for (let i = 0; i < pigment.length; i++) {
      pigment[i] += octave[i] * weight
    }
  }
  const coarse = grains(51, random)
  const fine = grains(163, random)
  const grit = grains(256, random)
  for (let i = 0; i < relief.length; i++) {
    const rough = coarse[i] * 0.49 + fine[i] * 0.39 + grit[i] * 0.23 + random() * 0.26
    const pit = Math.max(0, -fine[i] - coarse[i] * 0.24 - 0.69)
    relief[i] = rough - pit * 3
  }
  const data = new Uint8ClampedArray(relief.length * 4)
  for (let i = 0; i < relief.length; i++) {
    const left = i % size === 0 ? i + size - 1 : i - 1
    const right = i % size === size - 1 ? i - size + 1 : i + 1
    const dx = relief[right] - relief[left]
    const dy = relief[(i + size) % relief.length] - relief[(i + relief.length - size) % relief.length]
    data[i * 4] = 128 + 94 * dx
    data[i * 4 + 1] = 128 + 94 * dy
    data[i * 4 + 2] = 128 + 130 * relief[i]
    data[i * 4 + 3] = 128 + 65 * pigment[i]
  }
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}

/** A tileable field of grains of one size. The lattice wraps; neither the value nor its first derivative jumps at the edge. */
function grains(cells: number, random: () => number) {
  const grid = new Float32Array(cells * cells)
  for (let i = 0; i < grid.length; i++) {
    grid[i] = random()
  }
  const scale = cells / size
  const eased = Float32Array.from({length: size}, (_, i) => {
    const t = i * scale % 1
    return t * t * (3 - 2 * t)
  })
  const result = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y * scale)
    const a = row * cells
    const b = (row + 1) % cells * cells
    for (let x = 0; x < size; x++) {
      const left = Math.floor(x * scale)
      const right = (left + 1) % cells
      const low = grid[a + left] * (1 - eased[x]) + grid[a + right] * eased[x]
      const high = grid[b + left] * (1 - eased[x]) + grid[b + right] * eased[x]
      result[y * size + x] = low * (1 - eased[y]) + high * eased[y]
    }
  }
  return result
}
