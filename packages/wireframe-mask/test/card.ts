import type {Pixels} from '../src/main.ts'

/** A test card `width` × `height`: a soft gradient with a dark disc, a bright square and a few thin lines, as opaque as `alpha`. */
export default function card(width: number, height: number, alpha = 255): Pixels {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width
      const v = y / height
      const disc = (u - 0.35) ** 2 + (v - 0.5) ** 2 < 0.04
      const square = u > 0.6 && u < 0.85 && v > 0.2 && v < 0.45
      const line = Math.abs(v - 0.8 - (u - 0.5) * 0.2) < 0.004
      const value = disc ? 20 : (square || line ? 240 : 70 + 120 * u)
      data.set([value, value * 0.8 + 30, 200 - value * 0.5, alpha], (y * width + x) * 4)
    }
  }
  return {
    data,
    width,
    height,
  }
}

/** the mean of the mask, 0 to 1 */
export const brightness = ({data}: {data: Uint8Array}) => data.reduce((sum, value) => sum + value, 0) / data.length / 255
