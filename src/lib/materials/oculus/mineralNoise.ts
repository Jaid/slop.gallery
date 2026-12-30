import StableRandom from 'stable-random'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

const size = 256
const ease = (x: number) => x * x * (3 - 2 * x)

/**
 * A small table of noise, not a scan of the finish. RG: independent clouds (four octaves, 8 texels down to one), BA: independent grains. All centered on ½. Use at different scales and angles, as well as to displace subsequent lookups.
 *
 * The hardware filters whole octaves together, including at a grazing angle. A single 256×256 table serves a whole material, made only when that surface is in reach.
 */
export default function mineralNoise() {
  const random = new StableRandom({seed: 'oculus'})
  const data = random.bytes({size: size * size * 4})
  const sum = new Float32Array(size * size)
  for (const channel of [0, 1]) {
    sum.fill(0)
    for (const step of [8, 4, 2, 1]) {
      const count = size / step
      const grid = random.next().bytes({size: count * count})
      const weight = 0.26 * step ** 0.4
      for (let y = 0; y < size; y++) {
        const row = Math.floor(y / step)
        const top = row * count
        const bottom = (row + 1) % count * count
        const v = ease(y / step - row)
        for (let x = 0; x < size; x++) {
          const left = Math.floor(x / step)
          const right = (left + 1) % count
          const u = ease(x / step - left)
          const a = grid[top + left] * (1 - u) + grid[top + right] * u
          const b = grid[bottom + left] * (1 - u) + grid[bottom + right] * u
          sum[y * size + x] += (a * (1 - v) + b * v - 127.5) * weight
        }
      }
    }
    for (let i = channel; i < data.length; i += 4) {
      data[i] = Math.round(Math.max(0, Math.min(255, sum[Math.floor(i / 4)] + 127.5)))
    }
  }
  const table = new DataTexture(data, size, size)
  table.name = 'Oculus mineral noise'
  table.wrapS = RepeatWrapping
  table.wrapT = RepeatWrapping
  table.magFilter = LinearFilter
  table.minFilter = LinearMipmapLinearFilter
  table.generateMipmaps = true
  table.anisotropy = 4
  table.needsUpdate = true
  return table
}
