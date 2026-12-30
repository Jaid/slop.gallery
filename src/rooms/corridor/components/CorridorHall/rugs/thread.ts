import StableRandom from 'stable-random'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

/** Independent seeds for clumps, abrasion and dye lots. Sampled at several very different stretches. */
export function flecks(anisotropy: number) {
  const size = 256
  const seed = new StableRandom({seed: 177})
  return repeat('Dye lots', seed.bytes({size: size * size * 4}), size, anisotropy)
}

/**
 * A patch of interlacement, sloped across and along the warp in RG, self-shade in B and yarn-to-yarn variation in A. All four filter back to mid-gray.
 */
export function interlace(anisotropy: number) {
  const size = 384
  const total = size * size
  const seed = new StableRandom({seed: 811})
  const fuzz = seed.bytes({size: total})
  const relief = new Float32Array(total)
  const data = new Uint8ClampedArray(total * 4)
  const angle = 2 * Math.PI / size
  const cosU = Float32Array.from({length: size}, (_, x) => Math.cos(x * angle * 20))
  const cosV = Float32Array.from({length: size}, (_, y) => Math.cos(y * angle * 24))
  const bendU = Float32Array.from({length: size}, (_, x) => Math.sin(x * angle * 20) * 0.4)
  for (let i = 0; i < total; i++) {
    const x = i % size
    const y = Math.floor(i / size)
    const u = x * angle * 20
    const v = y * angle * 24
    const crossing = cosU[x] * cosV[y]
    const rib = Math.cos(2 * v + bendU[x]) * 0.42 + Math.cos(2 * u) * 0.13
    const twist = Math.cos(3 * u + 2 * v) * 0.11
    const weft = rib + crossing * 0.76 + twist
    const slub = fuzz[Math.floor(y / 8) * size + Math.floor(x / 9.6)] / 255 - 0.5
    const fiber = fuzz[i] / 255 - 0.5
    const height = weft + fiber * 0.38 + slub * 0.44
    relief[i] = height
    data[i * 4 + 2] = 128 + height * 109
    data[i * 4 + 3] = 128 + (slub + fiber * 0.5) * 173
  }
  for (let i = 0; i < total; i++) {
    const x = i % size
    const across = relief[x ? i - 1 : i + size - 1] - relief[x === size - 1 ? i - size + 1 : i + 1]
    const along = relief[(i + total - size) % total] - relief[(i + size) % total]
    data[i * 4] = 128 + across * 103
    data[i * 4 + 1] = 128 + along * 103
  }
  return repeat('Wool yarn', new Uint8Array(data.buffer, data.byteOffset, data.byteLength), size, anisotropy)
}

function repeat(name: string, data: Uint8Array<ArrayBuffer>, size: number, anisotropy: number) {
  const map = new DataTexture(data, size, size)
  map.name = name
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = anisotropy
  map.needsUpdate = true
  return map
}
