import StableRandom from 'stable-random'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

/** how many threads the tile of {@link brush} is wide, a texel each */
export const threads = 128

/** A small tile of plain noise, which the wool of the carpets reads at every scale. It comes with its mip chain, as a GPU pass here would need another render pipeline just to halve it. */
export default function brush() {
  const seed = new StableRandom({seed: 'brush'})
  const size = threads
  const data = seed.bytes({size: size * size * 4})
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
  map.name = 'Carpet brush'
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.anisotropy = graphicsProfile.surfaceAnisotropy
  map.needsUpdate = true
  return map
}
