export const byte = (value: number) => Math.min(255, Math.max(0, Math.round(value)))

/** Packs the slopes of the heights, by central differences across the seams, into the red and green of the pixels. `dx` and `dy` are how far apart the texels lie, in the unit of the heights. */
export default function packSlopes(heights: Float32Array, pixels: Uint8Array, width: number, dx: number, dy: number) {
  for (let i = 0; i < heights.length; i++) {
    const x = i % width
    const left = heights[x === 0 ? i + width - 1 : i - 1]
    const right = heights[x === width - 1 ? i - width + 1 : i + 1]
    const above = heights[(i + width) % heights.length]
    const below = heights[(i + heights.length - width) % heights.length]
    pixels[i * 4] = byte(128 + (right - left) * 63.5 / dx)
    pixels[i * 4 + 1] = byte(128 + (above - below) * 63.5 / dy)
  }
}
