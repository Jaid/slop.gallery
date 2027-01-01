import {smoothstep} from 'math'
import {mulberry32} from 'math/random'

import {byte} from '../antechamber/mineral.ts'

/** A medusa in repose. Lengths are in bell radii, measured down from the lip. */
export const [width, height] = [512, 1024]
export const span = 3.2
export const crown = 1.37
const step = span / width
const glow = (d: number, radius: number) => 1 / (1 + (d / radius) ** 2)

/** Density of the translucent bell in red, pearl light in green, stingers in blue and the frilled oral arms in alpha. The two sets of streamers catch the current at different rates. */
export default function medusa() {
  const state = mulberry32.create(89)
  const rand = () => mulberry32.sample(state)
  const pixels = new Uint8Array(width * height * 4)
  // Look a little way up into the umbrella. Both lips show through the jelly, the far one more diffusely.
  for (let row = 0; row < height; row++) {
    const y = (row + 0.5) * step - crown
    if (y > 0.64) {
      break
    }
    for (let col = 0; col < width; col++) {
      const x = (col + 0.5) * step - span / 2
      const i = (row * width + col) * 4
      const dome = Math.hypot(x, Math.min(0, y) / 0.87)
      const half = Math.sqrt(Math.max(0, 1 - x * x))
      const rim = y - half * (0.214 + 0.047 * Math.cos(24 * Math.asin(Math.min(1, Math.abs(x)))))
      const edge = Math.max(dome - 1, rim)
      const ribs = Math.asin(x / Math.max(Math.abs(x), Math.sqrt(Math.max(0, 1 - (y / 0.92) ** 2)))) * 24
      const arc = Math.sin(ribs / 2)
      const vein = glow(arc, 0.12) * smoothstep(-0.88, -0.5, y)
      const back = glow(y + half * 0.24, 0.038)
      const dots = glow(arc, 0.29) * glow(Math.sin(rim * 50), 0.41)
      const flecks = rand() ** 14
      const inside = 1 - smoothstep(-0.009, 0.009, edge)
      const heart = glow(Math.hypot(x, y * 1.7 + 0.51) - 0.32, 0.076)
      const body = 0.16 + 0.11 * arc ** 2 + 0.26 * back + 0.32 * heart + 0.35 * vein + 0.15 * flecks
      const pearl = dots * 0.7 + heart * 0.37 + back * 0.15 + flecks * 0.31
      const fade = 1 - smoothstep(0.13, 0.35, edge)
      pixels[i] = byte(255 * (body * inside + 0.51 * glow(edge, 0.085) * fade))
      pixels[i + 1] = byte(255 * (pearl * inside + glow(edge, 0.011) * fade))
    }
  }
  // Scan along each filament, not over the entire sheet. The broad arms fold like ribbons, narrow at each turn and tipped with light.
  for (let n = 0; n < 36; n++) {
    const arm = n < 4
    const root = arm ? (n - 1.5) * 0.18 : Math.sin(n * 2.4) * 0.896
    const phase = rand() * 2 * Math.PI
    const reach = arm ? 1.75 + rand() * 1.47 : 0.95 + rand() * 3.79
    const frequency = 2.3 + rand() * 3.2
    for (let row = 0; row < height; row++) {
      const y = (row + 0.5) * step - crown
      if (y < -0.15 || y > reach) {
        continue
      }
      const t = y / reach
      const fold = y * frequency + phase
      const wave = 0.24 * Math.sin(fold) + 0.27 * Math.cos(fold * 0.35) + 0.045 * Math.sin(fold * 2.47)
      const at = root * (1 - 0.42 * t) + wave * Math.min(y, 1)
      const tilt = Math.abs(Math.cos(fold * 2.1))
      const radius = arm ? (0.038 + 0.129 * tilt) * (1 - t) : 0.0065
      const light = (arm ? 0.42 : 0.67) * (1 - t) ** 0.63 * smoothstep(-0.15, 0.24, y)
      const limit = Math.ceil((at + radius + 0.065 + span / 2) / step)
      for (let col = Math.floor((at - radius - 0.065 + span / 2) / step); col < limit; col++) {
        const x = (col + 0.5) * step - span / 2 - at
        const d = Math.abs(x) - radius * (1 + 0.18 * Math.sin(y * 84 + 24 * x))
        const frill = glow(d, 0.018) + (d < 0 ? 0.37 + 0.25 * Math.sin(d * 131) : 0)
        const fiber = glow(x, radius) * (0.72 + 0.73 * glow(Math.sin(y * 41), 0.32))
        const i = (row * width + col) * 4 + (arm ? 3 : 2)
        pixels[i] = byte(pixels[i] + 255 * light * (arm ? frill : fiber))
      }
    }
  }
  return pixels
}
