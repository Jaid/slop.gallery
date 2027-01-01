/** how far from an edge distances are worked out, in texels; whatever lies farther away is that far */
export const band = 8

/**
 * How far every texel is from the edge of what `coverage` (0–1) covers, in texels, positive on it, up to {@link band} either way.
 *
 * Every texel an edge runs through knows from its coverage and the coverage around it where the edge lies and which way it runs, so distances are taken to short pieces of the edge itself instead of to the middles of texels, and slopes drawn from them don’t show the texels’ stairs.
 */
export default function distanceField(coverage: Float32Array, width: number, height: number) {
  // squared until the end, which spares a root for each of the hundreds of texels round every piece of the edge
  const field = new Float32Array(coverage.length).fill(band * band)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const cover = coverage[i]
      if (cover <= 0) {
        continue
      }
      const below = coverage[i - width]
      const above = coverage[i + width]
      const left = coverage[i - 1]
      const right = coverage[i + 1]
      // A whole texel only holds an edge where it touches an empty one.
      if (cover >= 1 && below > 0 && above > 0 && left > 0 && right > 0) {
        continue
      }
      const rising = coverage[i + width + 1] - coverage[i - width - 1]
      const falling = coverage[i - width + 1] - coverage[i + width - 1]
      const gx = rising + falling + 2 * (right - left)
      const gy = rising - falling + 2 * (above - below)
      const length = Math.hypot(gx, gy)
      if (length < 0.2) {
        continue
      }
      const nx = gx / length
      const ny = gy / length
      const [top, end] = [Math.min(band, height - 1 - y), Math.min(band, width - 1 - x)]
      for (let v = Math.max(-band, -y); v <= top; v++) {
        for (let u = Math.max(-band, -x); u <= end; u++) {
          const across = u * nx + v * ny + cover - 0.5
          const along = Math.max(0, Math.abs(v * nx - u * ny) - 0.6)
          const distance = across * across + along * along
          const at = i + v * width + u
          if (distance < field[at]) {
            field[at] = distance
          }
        }
      }
    }
  }
  return field.map((squared, i) => (coverage[i] < 0.5 ? -Math.sqrt(squared) : Math.sqrt(squared)))
}
