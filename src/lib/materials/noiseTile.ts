import type {StableSeed} from 'stable-random'

import StableRandom from 'stable-random'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '../rendering/graphicsMode.ts'

/** A small repeating tile of plain noise, four even rolls per texel, for reading at every scale. It comes with its mip chain, as a GPU pass here would need another render pipeline just to halve it, and its mips average to middle gray, so detail read from it fades before it could alias. */
export default function noiseTile({name, seed, size}: {
  name: string
  seed: StableSeed
  /** texels along either side, a power of two */
  size: number
}) {
  const random = new StableRandom({seed})
  const data = random.bytes({size: size * size * 4})
  const map = new DataTexture(data, size, size)
  const levels = [{
    data,
    width: size,
    height: size,
  }]
  for (let width = size / 2; width >= 1; width /= 2) {
    const source = levels.at(-1)!.data
    const stride = width * 2 * 4
    const level = new Uint8Array(width * width * 4)
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const start = 2 * y * stride + 8 * x
        for (let channel = 0; channel < 4; channel++) {
          const p = start + channel
          level[(y * width + x) * 4 + channel] = Math.round((source[p] + source[p + 4] + source[p + stride] + source[p + stride + 4]) / 4)
        }
      }
    }
    levels.push({
      data: level,
      width,
      height: width,
    })
  }
  map.mipmaps = levels
  map.name = name
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.anisotropy = graphicsProfile.surfaceAnisotropy
  map.needsUpdate = true
  return map
}
