import {smoothstep} from 'math'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping} from 'three/webgpu'

/** half the width of a pressed sheet, in meters */
export const halfSheet = 0.3
/** height range encoded in the blue channel, in meters */
const low = -0.002
const high = 0.016
const rib = (d: number, width: number) => 1 - smoothstep(0, width, Math.abs(d))
/** A single filtered lookup for the stamping: signed slopes in RG (128 = flat), normalized height in B. Mirrored sampling needs only a quarter sheet. */
export function createTinDie(anisotropy: number) {
  const size = 256
  const texel = halfSheet / size
  const heights = Float32Array.from({length: size * size}, (_, i) => stamp((i % size + 0.5) * texel, (Math.floor(i / size) + 0.5) * texel))
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < heights.length; i++) {
    const x = i % size
    const y = Math.floor(i / size)
    // Across a fold the nearest outside texel mirrors the edge texel.
    const du = heights[x === size - 1 ? i : i + 1] - heights[x === 0 ? i : i - 1]
    const dv = heights[y === size - 1 ? i : i + size] - heights[y === 0 ? i : i - size]
    data[i * 4] = Math.round(128 + 127 * du / (2 * texel))
    data[i * 4 + 1] = Math.round(128 + 127 * dv / (2 * texel))
    data[i * 4 + 2] = Math.round(255 * (heights[i] - low) / (high - low))
    data[i * 4 + 3] = 255
  }
  const die = new DataTexture(data, size, size)
  die.name = 'Pressed rosette die'
  die.wrapS = MirroredRepeatWrapping
  die.wrapT = MirroredRepeatWrapping
  die.magFilter = LinearFilter
  die.minFilter = LinearMipmapLinearFilter
  die.generateMipmaps = true
  die.anisotropy = anisotropy
  die.needsUpdate = true
  return die
}

/** One quadrant of the die, from its middle to its edge. Heights are in meters, not baked highlights. */
function stamp(x: number, y: number) {
  const r = Math.hypot(x, y)
  const wide = Math.max(x, y)
  const narrow = Math.min(x, y)
  // Fold onto the nearer of an axial or a diagonal petal. A flute down its middle stops short of the curled tip.
  const along = Math.max(wide, (wide + narrow) * Math.SQRT1_2)
  const across = Math.min(narrow, (wide - narrow) * Math.SQRT1_2)
  const petal = Math.max(0, 1 - ((along - 0.109) / 0.08) ** 2 - (across / 0.033) ** 2) ** 2
  const boss = rib(r, 0.04) * 0.012 + rib(r - 0.199, 0.009) * 0.004
  const molding = Math.max(wide, (x + y) * 0.62)
  const frame = smoothstep(0.219, 0.246, molding) * 0.0055 + rib(molding - 0.256, 0.008) * 0.0033
  // Little lentils in the spandrels and a domed clinch nail at each corner.
  const lentil = Math.max(0, 1 - ((x + y - 0.352) * Math.SQRT1_2 / 0.038) ** 2 - ((x - y) * Math.SQRT1_2 / 0.016) ** 2) ** 2
  const nail = rib(Math.hypot(x - 0.288, y - 0.288), 0.0055)
  return petal * (0.011 - rib(across, 0.0075) * 0.002) + boss + frame + lentil * 0.005 + nail * 0.002 - rib(wide - halfSheet, 0.004) * 0.0016
}
