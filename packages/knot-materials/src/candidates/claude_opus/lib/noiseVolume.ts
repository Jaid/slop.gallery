import {Data3DTexture, LinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType} from 'three/webgpu'

/** Edge length in texels. Every lattice period below divides it. */
const size = 64
/** Deterministic random numbers in 0–1 for all nodes of a cubic lattice. */
const randomLattice = (count: number, seed: number) => {
  const values = new Float32Array(count)
  let state = Math.imul(seed + 1, 0x9E_37_79_B1) >>> 0
  for (let index = 0; index < count; index++) {
    state = state + 0x6D_2B_79_F5 >>> 0
    let value = Math.imul(state ^ state >>> 15, state | 1)
    value ^= value + Math.imul(value ^ value >>> 7, value | 61)
    values[index] = ((value ^ value >>> 14) >>> 0) / 0x1_00_00_00_00
  }
  return values
}
/** Tileable value noise in 0–1. */
const softNoise = (period: number, seed: number) => {
  const lattice = randomLattice(period ** 3, seed)
  const result = new Float32Array(size ** 3)
  const low = new Uint8Array(size)
  const high = new Uint8Array(size)
  const blend = new Float32Array(size)
  for (let texel = 0; texel < size; texel++) {
    const position = texel / size * period
    const t = position % 1
    low[texel] = Math.floor(position)
    high[texel] = (low[texel] + 1) % period
    blend[texel] = t * t * t * (t * (t * 6 - 15) + 10)
  }
  const row = new Float64Array(period)
  let index = 0
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      const starts = [(low[z] * period + low[y]) * period, (low[z] * period + high[y]) * period, (high[z] * period + low[y]) * period, (high[z] * period + high[y]) * period]
      const weights = [(1 - blend[y]) * (1 - blend[z]), blend[y] * (1 - blend[z]), (1 - blend[y]) * blend[z], blend[y] * blend[z]]
      for (let node = 0; node < period; node++) {
        row[node] = weights[0] * lattice[starts[0] + node] + weights[1] * lattice[starts[1] + node] + weights[2] * lattice[starts[2] + node] + weights[3] * lattice[starts[3] + node]
      }
      for (let x = 0; x < size; x++) {
        const left = row[low[x]]
        result[index++] = left + (row[high[x]] - left) * blend[x]
      }
    }
  }
  return result
}
/** Tileable inverted cellular noise in 0–1, which looks like packed round billows. */
const billows = (period: number, seed: number) => {
  const jitter = randomLattice(period ** 3 * 3, seed)
  const result = new Float32Array(size ** 3)
  const texelsPerCell = size / period
  const candidates = new Float32Array(27 * 3)
  // the candidates a row of texels can reach at all: where they are along it and how far off it they are, squared
  const reachX = new Float64Array(27)
  const reachSquared = new Float64Array(27)
  for (let cz = 0; cz < period; cz++) {
    for (let cy = 0; cy < period; cy++) {
      for (let cx = 0; cx < period; cx++) {
        let write = 0
        for (let dz = -1; dz <= 1; dz++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const node = (((cz + dz + period) % period * period + (cy + dy + period) % period) * period + (cx + dx + period) % period) * 3
              candidates[write++] = dx + jitter[node]
              candidates[write++] = dy + jitter[node + 1]
              candidates[write++] = dz + jitter[node + 2]
            }
          }
        }
        for (let z = 0; z < texelsPerCell; z++) {
          for (let y = 0; y < texelsPerCell; y++) {
            let reached = 0
            for (let candidate = 0; candidate < candidates.length; candidate += 3) {
              const py = candidates[candidate + 1] - y / texelsPerCell
              const pz = candidates[candidate + 2] - z / texelsPerCell
              const squared = py * py + pz * pz
              if (!(squared < 1)) {
                continue
              }
              reachX[reached] = candidates[candidate]
              reachSquared[reached++] = squared
            }
            const start = ((cz * texelsPerCell + z) * size + cy * texelsPerCell + y) * size + cx * texelsPerCell
            for (let x = 0; x < texelsPerCell; x++) {
              let nearest = 1
              for (let candidate = 0; candidate < reached; candidate++) {
                const px = reachX[candidate] - x / texelsPerCell
                const squared = px * px + reachSquared[candidate]
                if (squared < nearest) {
                  nearest = squared
                }
              }
              result[start + x] = 1 - Math.sqrt(nearest)
            }
          }
        }
      }
    }
  }
  return result
}
const build = () => {
  const [large, medium, small] = [billows(4, 1), billows(8, 2), billows(16, 3)]
  const [soft4, soft8, soft16, fine8, fine16] = [softNoise(4, 4), softNoise(8, 5), softNoise(16, 6), softNoise(8, 7), softNoise(16, 8)]
  const data = new Uint8Array(size ** 3 * 4)
  for (let texel = 0; texel < size ** 3; texel++) {
    data[texel * 4] = Math.round((large[texel] * 0.6 + medium[texel] * 0.27 + small[texel] * 0.13) * 255)
    data[texel * 4 + 1] = Math.round((medium[texel] * 0.62 + small[texel] * 0.38) * 255)
    data[texel * 4 + 2] = Math.round((soft4[texel] * 0.53 + soft8[texel] * 0.29 + soft16[texel] * 0.18) * 255)
    data[texel * 4 + 3] = Math.round((fine8[texel] * 0.6 + fine16[texel] * 0.4) * 255)
  }
  const texture = new Data3DTexture(data, size, size, size)
  texture.name = 'Tileable cloud noise'
  texture.format = RGBAFormat
  texture.type = UnsignedByteType
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.wrapR = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}
let shared: Data3DTexture | undefined
/** Seamless 3D noise for ray marching, where procedural noise would be evaluated far too often. Channels: large billows, small billows, soft fractal noise, fine fractal noise. Generated once and shared by all materials. */
export const noiseVolume = () => {
  shared ??= build()
  return shared
}
