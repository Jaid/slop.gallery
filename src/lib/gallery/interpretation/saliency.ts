import type {WireframeMask} from 'wireframe-mask'

/**
 * How busy each part of a work is, as its X-ray tells: a grid over the work, its cells as square as the work’s shape allows, row by row from the bottom as a texture’s v runs, each the mean brightness of the X-ray in it, from 0 to 1.
 * A wireframe is fine and bright along a picture’s edges and coarse where it is plain, so a face or a crowd weighs far more than a clear sky; a radiograph glows where bones, machinery and whatever hides inside are, leaving empty space dark.
 */
export type Saliency = {
  columns: number
  rows: number
  weights: Float32Array
}

/** The saliency of the work whose X-ray the mask is, see {@link Saliency}, in a grid about `cells` cells across either way. */
export function saliencyOf({data, height, width}: WireframeMask, cells = 14): Saliency {
  const stretch = Math.sqrt(width / height)
  const columns = Math.max(1, Math.round(cells * stretch))
  const rows = Math.max(1, Math.round(cells / stretch))
  const columnOf = Int32Array.from({length: width}, (_, x) => Math.min(columns - 1, Math.floor(x * columns / width)))
  const sums = new Float64Array(columns * rows)
  const counts = new Float64Array(columns * rows)
  for (let y = 0; y < height; y++) {
    // The mask runs from the top, the grid from the bottom.
    const start = (rows - 1 - Math.min(rows - 1, Math.floor(y * rows / height))) * columns
    const offset = y * width
    for (let x = 0; x < width; x++) {
      const cell = start + columnOf[x]
      sums[cell] += data[offset + x]
      counts[cell]++
    }
  }
  return {
    columns,
    rows,
    weights: Float32Array.from(sums, (sum, cell) => (counts[cell] ? sum / counts[cell] / 255 : 0)),
  }
}
