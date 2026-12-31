import {smoothstep} from 'math'

import {byte} from './packSlopes.ts'

/** the pixels of the die, which shows half a fan of either rank, as the other halves are their mirror images */
export const [width, height] = [672, 880]
/** the radius of a fan, half as wide as the repeat, and how far the ranks stand above each other, in meters */
export const radius = 0.375
export const pitch = 0.245
const tau = Math.PI * 2
const roll = (x: number, w: number) => (Math.abs(x) < w ? 1 - smoothstep(0, w, Math.abs(x)) : 0)
const mask = (d: number) => 1 - smoothstep(-0.00052, 0.00052, d)
const crown = (x: number) => Math.sqrt(Math.max(0, radius ** 2 - x ** 2))
/** The die that pressed the fans into the plaster: their slopes in red and green, how the stain gathers in blue and where the leaf lies in alpha. */
export default function waterleaf() {
  const z = new Float32Array(width * height)
  const out = new Uint8Array(z.length * 4)
  const dx = radius / width
  const dy = pitch * 2 / height
  // There are only two changes of rank per column. Determine them once, then do the expensive work of the goldsmith only within reach of each cut.
  for (let x = 0; x < width; x++) {
    const u = (x + 0.5) * dx
    const a = crown(radius - u)
    const b = crown(u) + pitch
    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) * dy
      const front = v > a ? v - 2 * pitch : v
      const back = v > b ? v - 3 * pitch : (v + 2 * pitch <= b ? v + pitch : v - pitch)
      const point = back > front ? carving(u, back, true) : carving(radius - u, front, false)
      const i = y * width + x
      z[i] = point.z
      out[i * 4 + 2] = byte(point.stain * 255)
      out[i * 4 + 3] = byte(point.leaf * 255)
    }
  }
  // Mirror the slopes at the center line of each fan; only the vertical direction wraps.
  for (let i = 0; i < z.length; i++) {
    const x = i % width
    const along = z[x === width - 1 ? i : i + 1] - z[x === 0 ? i : i - 1]
    const up = z[(i + width) % z.length] - z[(i + z.length - width) % z.length]
    out[i * 4] = byte(128 + along * 63.5 / dx)
    out[i * 4 + 1] = byte(128 + up * 63.5 / dy)
  }
  return out
}
/** A waterleaf, doubled along its spine and with two little recurved sepals. The tails of the sepals run back into the stem. */
function blade(r: number, d: number, reach: number) {
  if (r <= reach - 0.095) {
    return Math.max(d - 0.00155, -0.00065 - d, 0.077 - r)
  }
  const t = Math.min(1, (r - reach + 0.095) / 0.095)
  const belly = Math.sin(t * Math.PI)
  const leaf = d - 0.00155 * (1 - t) - 0.0083 * belly * Math.sqrt(belly)
  const curl = Math.abs(d - t ** 2 * 0.035) - 0.0048 * Math.sin(Math.min(t * 1.36, 1) * Math.PI) ** 2
  const cleft = 0.0016 * belly - d
  return Math.max(Math.min(Math.max(leaf, cleft - 0.00065), Math.max(curl, t - 0.736)), 0.077 - r, r - reach)
}
/** The front rank has round shoulders, the second is more finely pleated. Ribs, petals, beading and bezel are all cut on the same die so they can be filtered together. */
function carving(across: number, up: number, odd: boolean) {
  const r = Math.hypot(up, across)
  const angle = Math.atan2(across, up)
  const step = odd ? 0.249 : 0.201
  const i = Math.round(angle / step)
  const d = Math.abs(angle - step * i) * r
  const phase = angle * tau / step
  const fold = Math.cos(phase) * 0.5 + 0.5
  const long = i % 2 === 0
  const length = (long ? 0.322 : 0.299) - smoothstep(0.82, 1.2, i * step) * 0.13
  const nib = i * step < 1.15 && r < length + 0.005 && r > 0.072 ? blade(r, d, length) : 1
  const flute = smoothstep(0.068, 0.238, r) * (1 - smoothstep(0.31, 0.353, r))
  const bead = long || Math.abs(0.321 - r) > 0.011 ? 1 : Math.hypot(d, 0.321 - r)
  const scallop = r - 0.326 - 0.014 * fold
  const lip = r - 0.365
  // Tiny punches in the gutter of the double rim, following an arc rather than a straight repeat.
  const punch = Math.abs(r - 0.352) < 0.007 ? Math.hypot(r - 0.352, Math.sin(angle * 80) * 0.0044) : 1
  const petal = r < 0.065 ? Math.cos(angle * (odd ? 12 : 14)) : 0
  const sun = r - 0.049 - 0.0058 * petal
  const bezel = r - 0.026
  const loop = r - 0.069
  const ring = Math.min(Math.abs(loop) - 0.0028, Math.abs(sun) - 0.002, bezel - 0.0038, Math.abs(r - 0.036) - 0.0013)
  const outline = Math.min(Math.abs(lip) - 0.0046, Math.abs(scallop) - 0.00165, long ? 1 : bead - 0.0057, punch - 0.0019)
  const line = Math.min(nib, ring, outline)
  const ridge = roll(lip, 0.0077) * 0.0037 + roll(scallop, 0.0038) * 0.0011 + (long ? 0 : roll(bead, 0.0068) * 0.0036)
  const socket = r >= 0.075 ? 0 : roll(r, 0.026) * 0.0092 + roll(bezel, 0.0047) * 0.0021 + roll(loop, 0.0058) * 0.0023 + roll(sun, 0.0044) * 0.0016
  const relief = flute * (fold * 0.0054 + roll(d, 0.008) * 0.0017)
  const reliefLeaf = (1 - smoothstep(-0.0015, 0.0016, line)) * 0.00078 - Math.min(0, line) * 0.08
  const vein = roll(d, 0.0012) * roll(r - length + 0.045, 0.045)
  const incision = roll(line - 0.0011, 0.0034) * 0.21 + roll(radius - r, 0.006) * 0.27
  const curl = (0.32 - 0.28 * fold) * flute * Math.sin(phase)
  const reflect = flute * (0.17 * fold + 0.28 * curl) + smoothstep(0.068, 0.33, r) * 0.17
  return {
    leaf: mask(line) * (1 - vein * 0.46),
    z: ridge + socket + relief + reliefLeaf - vein * 0.00035,
    stain: (odd ? 0.362 : 0.312) + reflect - incision,
  }
}
