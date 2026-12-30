import {clamp, lerp, smoothstep} from 'math'
import {mulberry32} from 'math/random'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

/**
 * A tile of water, in three scales of periodic value noise. Pack the two slopes as well as the height, so tiny broken reflections filter down to a smooth surface in the mip chain.
 * Alpha is a separate field of bubbles: clear centers, silver edges and a pinpoint of light.
 */
export default function rippleMap() {
  const size = 256
  const tile = (x: number, y: number) => (y & size - 1) * size + (x & size - 1)
  const seed = mulberry32.create(11_358)
  const random = () => mulberry32.sample(seed)
  const height = new Float32Array(size * size)
  for (const [period, weight] of [[7, 0.63], [16, 0.26], [37, 0.11]]) {
    const nodes = Float32Array.from({length: period ** 2}, random)
    const node = (x: number, y: number) => nodes[y % period * period + x % period]
    for (let i = 0; i < height.length; i++) {
      const x = (i % size + 0.5) * period / size
      const y = (Math.floor(i / size) + 0.5) * period / size
      const u = Math.floor(x)
      const v = Math.floor(y)
      const dx = smoothstep(0, 1, x - u)
      const row = (j: number) => lerp(node(u, j), node(u + 1, j), dx)
      height[i] += lerp(row(v), row(v + 1), smoothstep(0, 1, y - v)) * weight
    }
  }
  const rgba = new Uint8ClampedArray(height.length * 4)
  for (let i = 0; i < height.length; i++) {
    const [x, y] = [i % size, Math.floor(i / size)]
    rgba[i * 4] = 128 + (height[tile(x + 1, y)] - height[tile(x - 1, y)]) * 1960
    rgba[i * 4 + 1] = 128 + (height[tile(x, y + 1)] - height[tile(x, y - 1)]) * 1960
    rgba[i * 4 + 2] = 255 * height[i]
  }
  for (let i = 0; i < 1600; i++) {
    const radius = 0.7 + random() ** 4 * 6
    const [cx, cy] = [random() * size, random() * size]
    const light = 0.55 + random() * 0.45
    for (let y = Math.floor(cy - radius - 1); y < cy + radius + 1; y++) {
      for (let x = Math.floor(cx - radius - 1); x < cx + radius + 1; x++) {
        const [u, v] = [x - cx, y - cy]
        const distance = Math.hypot(u, v)
        const body = clamp(radius + 0.6 - distance, 0, 1)
        const rim = clamp(1.6 + distance - radius, 0, 1)
        const glint = Math.max(0, 1 - ((u + radius * 0.36) ** 2 + (v - radius * 0.46) ** 2) * 0.5)
        const index = tile(x, y) * 4 + 3
        rgba[index] = Math.max(rgba[index], 255 * light * body * (0.32 + rim * 0.53 + glint))
      }
    }
  }
  const map = new DataTexture(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength), size, size)
  map.name = 'Cistern ripples and air'
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
