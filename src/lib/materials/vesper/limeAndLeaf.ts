import {mulberry32} from 'math/random'

import packSlopes, {byte} from './packSlopes.ts'

/** the texels along either side */
export const size = 512

/** Mottling, with its own micro-normal in RG and a shorter-grained, independent field in A. */
export default function limeAndLeaf() {
  const state = mulberry32.create(317)
  const lattice = new Float32Array(size * size)
  for (let i = 0; i < lattice.length; i++) {
    lattice[i] = mulberry32.sample(state) - 0.5
  }
  const cloud = new Float32Array(lattice.length)
  const fine = new Float32Array(lattice.length)
  for (let pitch = 64; pitch >= 1; pitch /= 2) {
    const count = size / pitch
    const strength = 0.33 * (pitch / 64) ** 0.32
    for (let i = 0; i < cloud.length; i++) {
      const x = i % size / pitch
      const y = Math.floor(i / size) / pitch
      const u = Math.floor(x)
      const v = Math.floor(y)
      const fx = (x - u) ** 2 * (3 - 2 * (x - u))
      const fy = (y - v) ** 2 * (3 - 2 * (y - v))
      const next = (u + 1) % count
      const a = v * count
      const b = (v + 1) % count * count
      const n = (lattice[a + u] * (1 - fx) + lattice[a + next] * fx) * (1 - fy) + (lattice[b + u] * (1 - fx) + lattice[b + next] * fx) * fy
      cloud[i] += n * strength
      if (pitch <= 8) {
        fine[i] += n * 0.36
      }
    }
  }
  const pixels = new Uint8Array(size * size * 4)
  for (const [i, element] of cloud.entries()) {
    pixels[i * 4 + 2] = byte((element + 0.5) * 255)
    pixels[i * 4 + 3] = byte((fine[i] + 0.5) * 255)
    fine[i] = fine[i] * 1.65 + element * 0.75
  }
  packSlopes(fine, pixels, size, 1, 1)
  return pixels
}
