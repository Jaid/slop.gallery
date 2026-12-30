import {smoothstep} from 'math'

import {fieldBottom, fieldTop} from './field.ts'
import packSlopes, {byte} from './packSlopes.ts'

/** the radius of the fans, how far apart their ranks lie and how high the pattern is until it repeats, in meters */
export const radius = 0.3
export const step = (fieldTop - fieldBottom) / 20
export const repeat = 2 * step
export const [columns, rows] = [1024, 640]
const crest = (d: number, width: number) => 1 - smoothstep(0, width, Math.abs(d))
/** The die of the gilt palms: its slopes in red and green, its shades in blue and where it is gold in alpha. Differentiate once, before filtering: even below a pixel, each shoulder contributes its share of the slope. */
export default function palmettes() {
  const dx = 2 * radius / columns
  const dy = repeat / rows
  const heights = new Float32Array(columns * rows)
  const pixels = new Uint8Array(columns * rows * 4)
  // The design is symmetric. Cut the left half, then reflect it before taking central differences.
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns / 2; column++) {
      const {gold, height, tone} = fan((column + 0.5) * dx, (row + 0.5) * dy)
      for (const i of [row * columns + column, row * columns + columns - 1 - column]) {
        heights[i] = height
        pixels[i * 4 + 2] = byte(tone * 255)
        pixels[i * 4 + 3] = byte(gold * 255)
      }
    }
  }
  packSlopes(heights, pixels, columns, dx, dy)
  return pixels
}
// How high in the frontmost fan of a column this point falls. Take the remainder down from its crown: the next fan in front ends one full repeat lower.
function fromHub(x: number, y: number) {
  const crown = Math.sqrt(Math.max(0, radius ** 2 - x ** 2))
  return y + Math.floor((crown - y) / repeat) * repeat
}
/** A pair of overlapping palm fans. The ribs die into the rim like the folds of a shell; alternate ranks have different pierced heads and different numbers of folds. */
function fan(x: number, y: number) {
  const a = fromHub(x - radius, y)
  const b = fromHub(x, y - step)
  const odd = b > a
  const across = odd ? x : radius - x
  const up = Math.max(a, b)
  const r = Math.hypot(across, up)
  const theta = Math.atan2(across, up)
  const pitch = odd ? 0.22 : 0.273
  const rib = Math.round(theta / pitch)
  const offset = theta - rib * pitch
  const d = Math.abs(offset) * r
  const phase = offset * (2 * Math.PI / pitch)
  const petal = Math.cos(phase) * 0.5 + 0.5
  // Each reed flares into a pointed, split nib. Alternate long and short lancets.
  const t = smoothstep(0.055, 0.26, r)
  const long = rib % 2 === 0
  const tip = (long ? 0.257 : 0.234) - 0.101 * smoothstep(0.82, 1.15, rib * pitch)
  const width = 0.00145 + 0.0047 * crest(tip - r - 0.023, 0.054)
  const spear = Math.max(d - width, (r - tip) * 0.28 + d, 0.069 - r)
  const curl = smoothstep(tip - 0.068, tip, r)
  const barb = Math.abs(d - curl * 0.017) - Math.sin(Math.PI * curl) * 0.0032
  const nib = Math.max(Math.min(spear, barb), r - tip + 0.001, 0.069 - r, rib * pitch - 1.15)
  const scallop = r - 0.266 - petal * 0.009
  const arc = radius - r
  const gem = Math.hypot(r - 0.259, d)
  const bead = Math.abs(r - 0.057)
  const sun = r - 0.038 - Math.cos(theta * (odd ? 16 : 12)) * 0.004
  const hub = Math.min(bead - 0.004, Math.abs(sun) - 0.0036, r - 0.024)
  const line = Math.min(nib, hub, Math.abs(scallop) - 0.00165, long ? 1 : gem - 0.006, Math.abs(arc - 0.009) - 0.005)
  const gold = 1 - smoothstep(-0.00055, 0.00055, line)
  const body = t * (1 - smoothstep(0.255, 0.29, r))
  const flute = petal * body
  const reed = rib * pitch < 1.15 ? crest(d, width * 1.45) * smoothstep(0.06, 0.12, r) * (1 - smoothstep(tip - 0.016, tip, r)) : 0
  const boss = crest(r, 0.029) * 0.0075 + crest(bead, 0.006) * 0.0023 + crest(sun, 0.007) * 0.0018
  const roll = crest(arc - 0.009, 0.009) * 0.0032 + (long ? 0 : crest(gem, 0.007) * 0.0028)
  const raised = (1 - smoothstep(-0.001, 0.0016, line)) * 0.00068
  const height = flute * 0.0041 + roll + raised + reed * 0.0012 + boss
  const groove = crest(line - 0.0011, 0.0028) * 0.28 + crest(arc, 0.005) * 0.21
  const shade = smoothstep(0.06, 0.26, r) * 0.23 + flute * 0.19 + body * Math.sin(phase) * 0.075
  return {
    height,
    gold,
    tone: (odd ? 0.38 : 0.32) + shade - groove,
  }
}
