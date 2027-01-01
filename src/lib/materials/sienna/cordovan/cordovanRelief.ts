import {byte} from '../../vesper/packSlopes.ts'
import garden, {height, plate, width} from './garden.ts'

/** how far the mold raises the leather at most, in millimeters */
const depth = 2
/** how far apart its texels lie, in millimeters, along either side */
const texel = [0.837, 0.897] as const

/** The slopes the wooden mold pressed into the damp hide, softened as leather rounds off whatever it is pressed over. */
export default function cordovanRelief() {
  const pixels = garden(plate)
  const relief = new Float32Array(width * height)
  for (let i = 0; i < relief.length; i++) {
    relief[i] = pixels[i * 4] / 255 * depth
  }
  // Mirrored at either side, over again at the top.
  const before = new Float32Array(relief.length)
  for (const reach of [1, 2]) {
    before.set(relief)
    for (let y = 0; y < height; y++) {
      const row = y * width
      for (let x = 0; x < width; x++) {
        const left = x < reach ? reach - 1 - x : x - reach
        const right = x + reach < width ? x + reach : 2 * width - 1 - x - reach
        relief[row + x] = before[row + x] * 0.5 + (before[row + left] + before[row + right]) * 0.25
      }
    }
    before.set(relief)
    for (let y = 0; y < height; y++) {
      const row = y * width
      const below = (y - reach + height) % height * width
      const above = (y + reach) % height * width
      for (let x = 0; x < width; x++) {
        relief[row + x] = before[row + x] * 0.5 + (before[below + x] + before[above + x]) * 0.25
      }
    }
  }
  const slopes = new Uint8Array(width * height * 2)
  for (let i = 0; i < relief.length; i++) {
    const x = i % width
    const along = relief[x === width - 1 ? i : i + 1] - relief[x === 0 ? i : i - 1]
    const up = relief[(i + width) % relief.length] - relief[(i + relief.length - width) % relief.length]
    slopes[i * 2] = byte(128 + along / texel[0] * 63.5)
    slopes[i * 2 + 1] = byte(128 + up / texel[1] * 63.5)
  }
  return slopes
}
