import {mulberry32} from 'math/random'

/** the texels along either side */
export const size = 256

/** A filterable grain for the millimeter-scale work: two independent fractal fields, fine pits and individual grains. The large forms and the direction of bedding come from the shader, not this tile. */
export default function grain() {
  const array = new Uint8ClampedArray(size * size * 4)
  const state = mulberry32.create(511)
  const lattice = new Float32Array(size * size)
  for (let i = 0; i < lattice.length; i++) {
    lattice[i] = mulberry32.sample(state) * 2 - 1
    array[i * 4 + 3] = 128 + lattice[i] * 127
  }
  // Sum octaves of periodic value noise, each from a different part of the lattice.
  for (let channel = 0; channel < 3; channel++) {
    const coarse = channel === 2 ? 2 : 16
    let gain = 88
    for (let step = coarse; step >= 1; step /= 2) {
      const period = size / step
      const offset = Math.floor(mulberry32.sample(state) * lattice.length)
      for (let y = 0; y < size; y++) {
        const row = Math.floor(y / step)
        const top = offset + row * size
        const bottom = offset + (row + 1) % period * size
        const v = y % step / step
        const t = v * v * (3 - 2 * v)
        for (let x = 0; x < size; x++) {
          const i = (y * size + x) * 4 + channel
          const a = Math.floor(x / step)
          const b = (a + 1) % period
          const mask = lattice.length - 1
          const left = lattice[top + a & mask] * (1 - t) + lattice[bottom + a & mask] * t
          const right = lattice[top + b & mask] * (1 - t) + lattice[bottom + b & mask] * t
          const u = x % step / step
          array[i] = (step === coarse ? 128 : array[i]) + (left + (right - left) * u * u * (3 - 2 * u)) * gain
        }
      }
      gain *= 0.62
    }
  }
  return new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
}
