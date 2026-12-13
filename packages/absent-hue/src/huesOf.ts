/** the hues a picture shows, in degrees round Oklab’s hue circle, which OkHSL, OkHSV and OkLCh share */
export type Hues = {
  /** the hue farthest from every hue the picture shows much of */
  absent: number
  /** the hue most of its colorful parts show */
  dominant: number
}
/** how the hues are counted, each at {@link hueDefaults} where left out */
export type HueOptions = {
  /** how far every hue a picture shows keeps others away, in degrees, as the standard deviation of a Gaussian round the hue circle: the absent hue is the one they leave the most room round */
  absentSpread?: number
  /** how colorful a picture must be at least, as the chroma its pixels have past `grayChroma`, on average over all of them, for it to have hues to speak of */
  colorfulness?: number
  /** how far a hue a picture shows spreads over its neighbors, in degrees, likewise: the dominant hue is the middle of the most colorful band about that wide */
  dominantSpread?: number
  /** how colorful a pixel must be, as its chroma in Oklab, before its hue counts, so that grays and the noise in them stay out */
  grayChroma?: number
}
/** pixels as `ImageData` has them: row by row, red, green, blue and alpha, a byte each, in sRGB */
export type Pixels = {
  data: ArrayLike<number>
  height: number
  width: number
}

/** how the hues are counted where the options leave it out */
export const hueDefaults: Readonly<Required<HueOptions>> = {
  absentSpread: 45,
  colorfulness: 0.004,
  dominantSpread: 12,
  grayChroma: 0.03,
}
/** how many hues round the circle the count tells apart */
const bins = 72
/** each value of an sRGB byte in linear light */
const linear = Float32Array.from({length: 256}, (_, byte) => {
  const value = byte / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
})

/**
 * The hues the pixels show, each pixel’s weighed by how colorful it is, as its chroma in Oklab past that of grays, and how opaque: the one the colorful parts of the picture show most, and the one farthest from every hue it shows much of. Undefined for a picture without color to speak of, like a gray one.
 */
export default function huesOf({data, height, width}: Pixels, {absentSpread = hueDefaults.absentSpread, colorfulness = hueDefaults.colorfulness, dominantSpread = hueDefaults.dominantSpread, grayChroma = hueDefaults.grayChroma}: HueOptions = {}): Hues | undefined {
  const counts = new Float64Array(bins)
  let total = 0
  const pixels = width * height
  for (let pixel = 0; pixel < pixels; pixel++) {
    const at = pixel * 4
    const opacity = data[at + 3] / 255
    if (!(opacity > 0)) {
      continue
    }
    const red = linear[data[at]]
    const green = linear[data[at + 1]]
    const blue = linear[data[at + 2]]
    // Oklab, of which only the hue and chroma matter.
    const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
    const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
    const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
    const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short
    const b = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short
    const weight = (Math.hypot(a, b) - grayChroma) * opacity
    if (!(weight > 0)) {
      continue
    }
    // Shared between the two nearest bins, so a hue counts the same wherever it falls between them.
    const position = (Math.atan2(b, a) / (2 * Math.PI) + 1) % 1 * bins - 0.5
    const lower = Math.floor(position)
    const share = position - lower
    counts[(lower + bins) % bins] += weight * (1 - share)
    counts[(lower + 1) % bins] += weight * share
    total += weight
  }
  if (!(total > colorfulness * pixels)) {
    return undefined
  }
  return {
    absent: peak(blurred(counts, absentSpread), -1),
    dominant: peak(blurred(counts, dominantSpread), 1),
  }
}

/** The counts blurred by a Gaussian `spread` degrees wide all the way round the circle, so that even far from any hue they fall off toward the farthest point rather than lying flat. */
function blurred(counts: Float64Array, spread: number) {
  const sigma = Math.max(spread, 1e-3) / (360 / bins)
  const kernel = Array.from({length: bins}, (_, offset) => Math.exp(-0.5 * (Math.min(offset, bins - offset) / sigma) ** 2))
  const out = new Float64Array(bins)
  for (let bin = 0; bin < bins; bin++) {
    let sum = 0
    for (const [offset, weight] of kernel.entries()) {
      sum += counts[(bin + offset) % bins] * weight
    }
    out[bin] = sum
  }
  return out
}
/** The hue in degrees where the counts peak, highest or lowest as `sign` is 1 or -1, between the bins, through a parabola through the extreme one and its neighbors. */
function peak(counts: Float64Array, sign: number) {
  let best = 0
  for (let bin = 1; bin < bins; bin++) {
    if (counts[bin] * sign > counts[best] * sign) {
      best = bin
    }
  }
  const before = counts[(best + bins - 1) % bins]
  const after = counts[(best + 1) % bins]
  const bend = before - 2 * counts[best] + after
  const offset = bend === 0 ? 0 : Math.max(-0.5, Math.min(0.5, 0.5 * (before - after) / bend))
  return ((best + offset + 0.5) * 360 / bins % 360 + 360) % 360
}
