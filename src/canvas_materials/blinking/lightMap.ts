/**
 * The pixel work of reading a light map into the bulbs the blinking material switches on, on typed arrays, so a worker reads a 2K light map in well under a second.
 * A light map is the image an image model draws along with a work’s image, like Nano Banana 3 for a Christmas Orb’s result: every bulb of the picture’s lights, which the picture shows switched off, as a shape in the color and brightness of its light on transparency or black.
 */

/** how far beyond a bulb’s edge the stored distances reach, in radii of the bulb: the glow can reach no further */
export const maxReach = 10
/**
 * how much stronger the picture’s edges have to be along a bulb’s border than along the same border moved off it for the bulb to agree with the picture, see {@link outlineContrast}
 * On 28 Nano Banana 3 answers of 09.12.2026 and the takes of 10.12.2026, 73–100% of the bulbs of a right light map passed, 52% of the one drawn for another composition and at most 59% of every map moved by a few percent of the picture or mirrored.
 */
export const outlineThreshold = 1.3
/** how much of an answer image has to be nearly black, laid over black, for it to be a light map: Nano Banana 3’s light maps were 97–99.6% black, its pictures at most 29% */
export const mapBlackness = 0.75
/** how a light map is read, as the Christmas Orb playground settled it on 10.12.2026 */
export const readingSettings: ReadingSettings = {
  floor: 96,
  speck: 0.25,
  blend: 0.5,
  agreement: 0.65,
}
/** how far a bulb’s border may lie off the picture’s outline and still count as on it, in pixels, as the light maps are drawn a pixel or two off */
const outlineSlack = 2

/** 8-bit RGBA pixels, row by row from the top, like `ImageData` */
export type Pixels = {
  data: Uint8Array | Uint8ClampedArray
  height: number
  width: number
}

/** a shape of 8-connected pixels the light map lit: a bulb, or a speck once it turns out too small */
export type Shape = {
  area: number
  bottom: number
  left: number
  right: number
  /** where its pixels begin in {@link Shapes.pixels}, which holds them one after the other */
  start: number
  top: number
  /** its centroid, in pixels */
  x: number
  y: number
}

/** the shapes of a mask, with the indices of their pixels, each shape’s together */
export type Shapes = {
  pixels: Int32Array
  shapes: Array<Shape>
}

/** what is read off a light map, see {@link readLightMap} */
export type ReadingSettings = {
  /** the share of bulbs whose border has to run along an outline of the picture for its lights to blink (see {@link outlineContrast}): a light map drawn for another composition would light the wrong places (right maps agreed 73–100%, the one drawn for another composition 52%, maps moved by a few percent or mirrored at most 59%) */
  agreement: number
  /** how sharply the nearest bulb wins where glows meet, in radii of the bulb: two equally near bulbs count 0.35 of it nearer than one, and their colors blend over about as far */
  blend: number
  /** how bright a pixel’s brightest channel has to be to belong to a bulb, 0–255; JPEG’s noise around black and the glow some maps draw stay under it */
  floor: number
  /** the smallest share of the median bulb’s area a shape needs to count as a bulb; faint ghosts of textured things, like a wreath, cross the floor in specks */
  speck: number
}

/** what {@link readLightMap} found */
export type LightSummary = {
  /** the bulbs of string A and of string B, which take turns */
  a: number
  /** the share of bulbs whose border runs along an outline of the picture, see {@link outlineContrast} */
  agreement: number
  b: number
  bulbs: number
  /** how many of the picture’s pixels a pixel of the glow textures spans along each side, see {@link fieldScaleOf} */
  fieldScale: number
  height: number
  /** the median area of the bulbs kept, in pixels */
  medianArea: number
  /** the shapes dropped as specks */
  specks: number
  width: number
}

/** the textures the blinking material reads, RGBA, row by row from the top */
export type LightTextures = {
  /** at the picture’s size over {@link LightSummary.fieldScale}, the light the bulbs of string A cast nearby in sRGB, their color as bright as they shine, blended by nearness, and in alpha, which sRGB textures keep linear, how far they are: from the nearest bulb’s edge in its radii over {@link maxReach}, 255 for out of reach */
  lightsA: Uint8Array
  /** the same for string B */
  lightsB: Uint8Array
  /** string A’s bulbs in red, string B’s in green and how deep inside its bulb each pixel lies in blue (see {@link depthsOf}), at the picture’s size */
  masks: Uint8Array
}
/** what {@link readLightMap} found, with the textures the blinking material reads if enough of the bulbs agree with the picture for them to blink */
export type LightReading = LightSummary & {textures?: LightTextures}

type Color = [number, number, number]

/** The brightest channel of each pixel, so a dim red bulb counts as much as a gray one as bright. */
export function brightest({data, height, width}: Pixels) {
  const value = new Uint8Array(width * height)
  for (let pixel = 0; pixel < value.length; pixel++) {
    const index = pixel * 4
    value[pixel] = Math.max(data[index], data[index + 1], data[index + 2])
  }
  return value
}

/**
 * `pixels` laid over black, each channel times its alpha, as a light map’s transparency means no light; `pixels` themselves where every pixel is opaque, like a JPEG’s.
 * Asked for a transparent background, Nano Banana 3 answers the light map as a PNG whose transparent pixels hide a gray of about 138 and whose bulbs fade out in faint halos, which would count as bright as their color otherwise.
 */
export function overBlack(pixels: Pixels): Pixels {
  const {data, height, width} = pixels
  let opaque = true
  for (let index = 3; index < data.length && opaque; index += 4) {
    opaque = data[index] === 255
  }
  if (opaque) {
    return pixels
  }
  const laid = new Uint8Array(data.length)
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3] / 255
    laid[index] = Math.round(data[index] * alpha)
    laid[index + 1] = Math.round(data[index + 1] * alpha)
    laid[index + 2] = Math.round(data[index + 2] * alpha)
    laid[index + 3] = 255
  }
  return {
    data: laid,
    width,
    height,
  }
}

/** The share of pixels whose brightest channel stays under 40, laid over black: a light map is almost all black (97–99.6% in the blink-masks runs), a picture rarely is (at most 29%). */
export function blackShare(pixels: Pixels) {
  const value = brightest(overBlack(pixels))
  let black = 0
  for (const level of value) {
    if (level < 40) {
      black++
    }
  }
  return black / Math.max(1, value.length)
}

/** The 8-connected shapes of the pixels at least `floor` bright, leaving out those under `minimumArea` pixels. */
export function shapesOf(value: Uint8Array, width: number, height: number, floor: number, minimumArea = 3): Shapes {
  let lit = 0
  for (const level of value) {
    if (level >= floor) {
      lit++
    }
  }
  const pixels = new Int32Array(lit)
  const seen = new Uint8Array(value.length)
  const stack = new Int32Array(lit)
  const shapes: Array<Shape> = []
  let used = 0
  for (let first = 0; first < value.length; first++) {
    if (seen[first] || value[first] < floor) {
      continue
    }
    const start = used
    let top = 0
    stack[top++] = first
    seen[first] = 1
    let sumX = 0
    let sumY = 0
    let left = width
    let right = 0
    let upper = height
    let lower = 0
    while (top) {
      const pixel = stack[--top]
      pixels[used++] = pixel
      const x = pixel % width
      const y = (pixel - x) / width
      sumX += x
      sumY += y
      left = Math.min(left, x)
      right = Math.max(right, x)
      upper = Math.min(upper, y)
      lower = Math.max(lower, y)
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) {
          continue
        }
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) {
            continue
          }
          const neighbor = ny * width + nx
          if (!(!seen[neighbor] && value[neighbor] >= floor)) {
            continue
          }
          seen[neighbor] = 1
          stack[top++] = neighbor
        }
      }
    }
    const area = used - start
    if (area < minimumArea) {
      // Its pixels are overwritten by the next shape’s.
      used = start
      continue
    }
    shapes.push({
      area,
      start,
      x: sumX / area,
      y: sumY / area,
      left,
      right,
      top: upper,
      bottom: lower,
    })
  }
  return {
    pixels: pixels.subarray(0, used),
    shapes,
  }
}

/** The median of `values`, `NaN` for none. */
export function median(values: ReadonlyArray<number>) {
  if (!values.length) {
    return Number.NaN
  }
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** The shapes at least `speck` times as large as the median shape. */
export function bulbsOf(shapes: ReadonlyArray<Shape>, speck: number) {
  const typical = median(shapes.map(shape => shape.area))
  return shapes.filter(shape => shape.area >= typical * speck)
}

/**
 * The string each bulb goes into, 0 or 1, so that every edge of the bulbs’ minimum spanning tree joins one of each: neighbors along a string of fairy lights alternate.
 * Prim’s algorithm over the distances between their centroids, then a walk down the tree from the first bulb.
 */
export function alternate(bulbs: ReadonlyArray<Pick<Shape, 'x' | 'y'>>) {
  const count = bulbs.length
  const side = new Int8Array(count)
  side.fill(-1)
  if (!count) {
    return side
  }
  const inTree = new Uint8Array(count)
  const best = new Float64Array(count)
  best.fill(Number.POSITIVE_INFINITY)
  const parent = new Int32Array(count)
  parent.fill(-1)
  const children: Array<Array<number>> = Array.from({length: count}, () => [])
  best[0] = 0
  for (let step = 0; step < count; step++) {
    let next = -1
    for (let index = 0; index < count; index++) {
      if (!inTree[index] && (next < 0 || best[index] < best[next])) {
        next = index
      }
    }
    inTree[next] = 1
    if (parent[next] >= 0) {
      children[parent[next]].push(next)
    }
    const {x, y} = bulbs[next]
    for (let index = 0; index < count; index++) {
      if (inTree[index]) {
        continue
      }
      const distance = Math.hypot(bulbs[index].x - x, bulbs[index].y - y)
      if (!(distance < best[index])) {
        continue
      }
      best[index] = distance
      parent[index] = next
    }
  }
  const queue = [0]
  side[0] = 0
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head]
    for (const child of children[node]) {
      side[child] = 1 - side[node]
      queue.push(child)
    }
  }
  return side
}

/**
 * The shapes, every piece that lies within the box of a larger one, grown by a tenth of its size, merged into it: a bulb the light map drew with its details, like its filament in black lines, falls apart into its body and the bits between the lines, which belong to one bulb, and a bit at its edge may reach a little beyond the body.
 * Separate bulbs lie side by side rather than one in the box of another.
 */
export function mergePieces({pixels, shapes}: Shapes): Shapes {
  const order = shapes.keys().toArray().toSorted((a, b) => shapes[b].area - shapes[a].area)
  const owner = new Int32Array(shapes.length)
  owner.fill(-1)
  for (const [rank, index] of order.entries()) {
    const piece = shapes[index]
    for (const larger of order.slice(0, rank)) {
      const box = shapes[larger]
      const margin = Math.max(1, Math.round(0.1 * (Math.max(box.right - box.left, box.bottom - box.top) + 1)))
      if (owner[larger] === -1 && piece.left >= box.left - margin && piece.right <= box.right + margin && piece.top >= box.top - margin && piece.bottom <= box.bottom + margin) {
        owner[index] = larger
        break
      }
    }
  }
  const members = new Map<number, Array<number>>
  for (const index of order) {
    const root = owner[index] === -1 ? index : owner[index]
    members.set(root, [...members.get(root) ?? [], index])
  }
  const merged = new Int32Array(pixels.length)
  const result: Array<Shape> = []
  let used = 0
  // In the order the shapes were found, top to bottom, so the strings start from the same bulb as before.
  for (const root of shapes.keys().filter(index => members.has(index))) {
    const start = used
    const whole = {...shapes[root]}
    let sumX = 0
    let sumY = 0
    for (const index of members.get(root)!) {
      const piece = shapes[index]
      merged.set(pixels.subarray(piece.start, piece.start + piece.area), used)
      used += piece.area
      sumX += piece.x * piece.area
      sumY += piece.y * piece.area
      whole.left = Math.min(whole.left, piece.left)
      whole.right = Math.max(whole.right, piece.right)
      whole.top = Math.min(whole.top, piece.top)
      whole.bottom = Math.max(whole.bottom, piece.bottom)
    }
    const area = used - start
    result.push({
      ...whole,
      start,
      area,
      x: sumX / area,
      y: sumY / area,
    })
  }
  return {
    pixels: merged,
    shapes: result,
  }
}

/** How strong the picture’s edges are at every pixel: the magnitude of the Sobel gradient of its luma, 0 along the picture’s own border. */
export function edgeStrength({data, height, width}: Pixels) {
  const luma = new Float32Array(width * height)
  for (let pixel = 0; pixel < luma.length; pixel++) {
    luma[pixel] = 0.2126 * data[pixel * 4] + 0.7152 * data[pixel * 4 + 1] + 0.0722 * data[pixel * 4 + 2]
  }
  const strength = new Float32Array(width * height)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pixel = y * width + x
      const above = pixel - width
      const below = pixel + width
      const across = luma[above + 1] + 2 * luma[pixel + 1] + luma[below + 1] - luma[above - 1] - 2 * luma[pixel - 1] - luma[below - 1]
      const down = luma[below - 1] + 2 * luma[below] + luma[below + 1] - luma[above - 1] - 2 * luma[above] - luma[above + 1]
      strength[pixel] = Math.hypot(across, down)
    }
  }
  return strength
}

/**
 * How much stronger the picture’s edges, `edges` from {@link edgeStrength}, are along the border of `bulb` than along the same border moved off it, 1.5 bulbs away in eight directions, the median of those; both where it fits best within {@link outlineSlack} pixels.
 * Whether a bulb is painted lit, switched off, colored or clear, its glass has an outline where the light map’s shape ends, while a shape drawn beside it borders on whatever is there, as does the shape moved away. So unlike its color, which the light map chooses freely for a clear bulb, the outline tells a light map drawn for the picture from one drawn for another composition or out of place.
 */
export function outlineContrast(bulb: Shape, pixels: Int32Array, edges: Float32Array, width: number, height: number) {
  // the bulb’s pixels in its box, a pixel of margin round it, to find its border
  const boxWidth = bulb.right - bulb.left + 3
  const boxHeight = bulb.bottom - bulb.top + 3
  const inside = new Uint8Array(boxWidth * boxHeight)
  for (let at = bulb.start; at < bulb.start + bulb.area; at++) {
    const pixel = pixels[at]
    const x = pixel % width
    inside[((pixel - x) / width - bulb.top + 1) * boxWidth + x - bulb.left + 1] = 1
  }
  const borderX: Array<number> = []
  const borderY: Array<number> = []
  for (let y = 1; y < boxHeight - 1; y++) {
    for (let x = 1; x < boxWidth - 1; x++) {
      const cell = y * boxWidth + x
      if (!(inside[cell] && !(inside[cell - 1] && inside[cell + 1] && inside[cell - boxWidth] && inside[cell + boxWidth]))) {
        continue
      }
      borderX.push(x + bulb.left - 1)
      borderY.push(y + bulb.top - 1)
    }
  }
  /** the mean edge strength along the border moved by `offsetX`, `offsetY`, where it fits best within the slack */
  const along = (offsetX: number, offsetY: number) => {
    let best = 0
    for (let slackY = -outlineSlack; slackY <= outlineSlack; slackY++) {
      for (let slackX = -outlineSlack; slackX <= outlineSlack; slackX++) {
        let sum = 0
        for (const [index, x] of borderX.entries()) {
          const movedX = Math.min(width - 1, Math.max(0, x + offsetX + slackX))
          const movedY = Math.min(height - 1, Math.max(0, borderY[index] + offsetY + slackY))
          sum += edges[movedY * width + movedX]
        }
        best = Math.max(best, sum / borderX.length)
      }
    }
    return best
  }
  const reach = Math.max(8, 1.5 * (Math.max(bulb.right - bulb.left, bulb.bottom - bulb.top) + 1))
  const away = Array.from({length: 8}, (_, direction) => along(Math.round(Math.cos(direction * Math.PI / 4) * reach), Math.round(Math.sin(direction * Math.PI / 4) * reach)))
  // A border on blank paper away from the bulb has no edges at all.
  return along(0, 0) / Math.max(1, median(away))
}

/** The light the light map gave a bulb, each channel 0–1, as bright as it was drawn: the mean of its pixels at least 60% as bright as its brightest, so the antialiased edge doesn’t dim it. */
export function drawnLight(shape: Shape, pixels: Int32Array, {data}: Pixels): Color {
  let peak = 0
  for (let index = shape.start; index < shape.start + shape.area; index++) {
    const offset = pixels[index] * 4
    peak = Math.max(peak, data[offset], data[offset + 1], data[offset + 2])
  }
  const floor = peak * 0.6
  let r = 0
  let g = 0
  let b = 0
  let count = 0
  for (let index = shape.start; index < shape.start + shape.area; index++) {
    const offset = pixels[index] * 4
    if (Math.max(data[offset], data[offset + 1], data[offset + 2]) < floor) {
      continue
    }
    r += data[offset]
    g += data[offset + 1]
    b += data[offset + 2]
    count++
  }
  return [r / count / 255, g / count / 255, b / count / 255]
}

/** The squared Euclidean distance from every pixel to the nearest one set in `features`, exactly, in two separable passes (Felzenszwalb & Huttenlocher). */
export function squaredDistances(features: Uint8Array, width: number, height: number) {
  // far beyond any squared distance in a window, yet small enough that adding q² to it stays exact
  const far = 1e12
  const grid = Float64Array.from(features, value => (value ? 0 : far))
  const size = Math.max(width, height)
  const f = new Float64Array(size)
  const parabolas = new Int32Array(size)
  const bounds = new Float64Array(size + 1)
  const pass = (offset: number, stride: number, length: number) => {
    for (let q = 0; q < length; q++) {
      f[q] = grid[offset + q * stride]
    }
    // the lower envelope of the parabolas rooted at each sample
    let k = 0
    parabolas[0] = 0
    bounds[0] = Number.NEGATIVE_INFINITY
    bounds[1] = Number.POSITIVE_INFINITY
    for (let q = 1; q < length; q++) {
      let s = (f[q] + q * q - f[parabolas[k]] - parabolas[k] * parabolas[k]) / (2 * (q - parabolas[k]))
      while (s <= bounds[k]) {
        k--
        s = (f[q] + q * q - f[parabolas[k]] - parabolas[k] * parabolas[k]) / (2 * (q - parabolas[k]))
      }
      k++
      parabolas[k] = q
      bounds[k] = s
      bounds[k + 1] = Number.POSITIVE_INFINITY
    }
    k = 0
    for (let q = 0; q < length; q++) {
      while (bounds[k + 1] < q) {
        k++
      }
      grid[offset + q * stride] = (q - parabolas[k]) ** 2 + f[parabolas[k]]
    }
  }
  for (let x = 0; x < width; x++) {
    pass(x, width, height)
  }
  for (let y = 0; y < height; y++) {
    pass(y * width, 1, width)
  }
  return grid
}

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
const toSrgb = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055)

/**
 * How many of the picture’s pixels a pixel of the glow textures spans along each side for bulbs of `medianArea` pixels: the typical bulb keeps a radius of at least 6 of them, while a glow reaching ten radii from a large bulb is figured on a coarser grid, 16 times faster at 4.
 * The glow is smooth and drawn only around the bulbs, whose edges the masks keep at the picture’s full size.
 */
export function fieldScaleOf(medianArea: number) {
  const radius = Math.sqrt((medianArea || 0) / Math.PI)
  return Math.min(4, Math.max(1, Math.floor(radius / 6)))
}

/**
 * How far the bulbs are from every pixel and the light they cast there, blended over the bulbs within reach by nearness: the distance is a soft minimum, `-blend · ln Σ e^(−d / blend)`, and the light a weighted mean in linear light, so where two glows meet there is neither a seam nor an edge between their colors.
 * Distances are measured from each bulb’s edge in its own radii, so tiny lights get tiny glows. Figured on a grid `scale` times coarser than the picture of `width` × `height`, a cell counting as the bulb’s where any of its pixels is; `distance` holds them over {@link maxReach} as 0–255, 255 out of reach, `light` the light as 8-bit sRGB, both on that grid.
 */
export function glowField({pixels, shapes}: Shapes, lights: ReadonlyArray<Color>, width: number, height: number, blend: number, scale = 1) {
  const fieldWidth = Math.ceil(width / scale)
  const fieldHeight = Math.ceil(height / scale)
  const nearness = new Float32Array(fieldWidth * fieldHeight)
  const sums = new Float32Array(fieldWidth * fieldHeight * 3)
  for (const [index, shape] of shapes.entries()) {
    // in cells of the grid
    const radius = Math.max(1.5, Math.sqrt(shape.area / Math.PI)) / scale
    const margin = Math.ceil(radius * maxReach) + 1
    const left = Math.max(0, Math.floor(shape.left / scale) - margin)
    const right = Math.min(fieldWidth - 1, Math.floor(shape.right / scale) + margin)
    const top = Math.max(0, Math.floor(shape.top / scale) - margin)
    const bottom = Math.min(fieldHeight - 1, Math.floor(shape.bottom / scale) + margin)
    const boxWidth = right - left + 1
    const boxHeight = bottom - top + 1
    const features = new Uint8Array(boxWidth * boxHeight)
    for (let at = shape.start; at < shape.start + shape.area; at++) {
      const pixel = pixels[at]
      const x = pixel % width
      const y = (pixel - x) / width
      features[(Math.floor(y / scale) - top) * boxWidth + Math.floor(x / scale) - left] = 1
    }
    const squared = squaredDistances(features, boxWidth, boxHeight)
    const [r, g, b] = lights[index].map(toLinear)
    const reach = (maxReach * radius) ** 2
    for (let y = 0; y < boxHeight; y++) {
      for (let x = 0; x < boxWidth; x++) {
        const distanceSquared = squared[y * boxWidth + x]
        if (distanceSquared > reach) {
          continue
        }
        const weight = Math.exp(-Math.sqrt(distanceSquared) / radius / blend)
        const cell = (y + top) * fieldWidth + x + left
        nearness[cell] += weight
        sums[cell * 3] += weight * r
        sums[cell * 3 + 1] += weight * g
        sums[cell * 3 + 2] += weight * b
      }
    }
  }
  const distance = new Uint8Array(fieldWidth * fieldHeight)
  const light = new Uint8Array(fieldWidth * fieldHeight * 3)
  for (const [cell, total] of nearness.entries()) {
    if (!total) {
      distance[cell] = 255
      continue
    }
    distance[cell] = Math.round(Math.min(maxReach, Math.max(0, -blend * Math.log(total))) / maxReach * 255)
    for (let channel = 0; channel < 3; channel++) {
      light[cell * 3 + channel] = Math.round(toSrgb(Math.min(1, sums[cell * 3 + channel] / total)) * 255)
    }
  }
  return {
    distance,
    light,
    width: fieldWidth,
    height: fieldHeight,
  }
}

/**
 * How deep inside its bulb every pixel of `shapes` lies, as 0–255 at the picture’s size of `width` × `height`: its distance from the bulb’s edge over the deepest one in that bulb, so 255 is the bulb’s heart, the middle of a round one or the spine of a long one, whatever its size; 0 outside of every bulb.
 * Holes a bulb closes round, like a filament drawn into it, count as inside, so they don’t make an edge in its middle.
 */
export function depthsOf({pixels, shapes}: Shapes, width: number, height: number) {
  const depths = new Uint8Array(width * height)
  for (const shape of shapes) {
    // the shape’s box with a pixel of outside all round
    const left = shape.left - 1
    const top = shape.top - 1
    const boxWidth = shape.right - shape.left + 3
    const boxHeight = shape.bottom - shape.top + 3
    const inside = new Uint8Array(boxWidth * boxHeight)
    for (let at = shape.start; at < shape.start + shape.area; at++) {
      const pixel = pixels[at]
      const x = pixel % width
      inside[((pixel - x) / width - top) * boxWidth + x - left] = 1
    }
    // Outside is what the box’s corner reaches without crossing the shape, 4-connected, so a diagonal gap in its outline doesn’t let the outside in.
    const outside = new Uint8Array(inside.length)
    outside[0] = 1
    const stack = [0]
    while (stack.length) {
      const cell = stack.pop()!
      const x = cell % boxWidth
      for (const next of [x > 0 ? cell - 1 : -1, x < boxWidth - 1 ? cell + 1 : -1, cell - boxWidth, cell + boxWidth]) {
        if (!(next >= 0 && next < inside.length && !inside[next] && !outside[next])) {
          continue
        }
        outside[next] = 1
        stack.push(next)
      }
    }
    const squared = squaredDistances(outside, boxWidth, boxHeight)
    const cellOf = (pixel: number) => {
      const x = pixel % width
      return ((pixel - x) / width - top) * boxWidth + x - left
    }
    let deepest = 0
    for (let at = shape.start; at < shape.start + shape.area; at++) {
      deepest = Math.max(deepest, squared[cellOf(pixels[at])])
    }
    deepest = Math.sqrt(deepest)
    for (let at = shape.start; at < shape.start + shape.area; at++) {
      depths[pixels[at]] = Math.round(Math.sqrt(squared[cellOf(pixels[at])]) / deepest * 255)
    }
  }
  return depths
}

/** a Gaussian of σ 0.7 px, which softens a mask’s edges below a pixel, as the evaluation’s ImageMagick `-blur 0x0.7` did */
const softening = (() => {
  const weights = [-2, -1, 0, 1, 2].map(offset => Math.exp(-(offset ** 2) / (2 * 0.7 ** 2)))
  const sum = weights.reduce((total, weight) => total + weight, 0)
  return weights.map(weight => weight / sum)
})()

/** `mask` with its edges softened by {@link softening}, separably, the edge pixels repeated beyond the image; only around `shapes`, the shapes it holds, as it is black everywhere else. */
export function soften(mask: Uint8Array, width: number, height: number, shapes: ReadonlyArray<Pick<Shape, 'bottom' | 'left' | 'right' | 'top'>>) {
  const out = new Uint8Array(mask.length)
  for (const shape of shapes) {
    // The box reaches as far as the blur spreads the shape; overlapping boxes write the same values.
    const left = Math.max(0, shape.left - 2)
    const right = Math.min(width - 1, shape.right + 2)
    const top = Math.max(0, shape.top - 2)
    const bottom = Math.min(height - 1, shape.bottom + 2)
    const boxWidth = right - left + 1
    // Rows two beyond the box above and below, which the vertical pass reads.
    const first = Math.max(0, top - 2)
    const last = Math.min(height - 1, bottom + 2)
    const across = new Float32Array(boxWidth * (last - first + 1))
    for (let y = first; y <= last; y++) {
      for (let x = left; x <= right; x++) {
        let sum = 0
        for (let tap = -2; tap <= 2; tap++) {
          sum += mask[y * width + Math.min(width - 1, Math.max(0, x + tap))] * softening[tap + 2]
        }
        across[(y - first) * boxWidth + x - left] = sum
      }
    }
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        let sum = 0
        for (let tap = -2; tap <= 2; tap++) {
          sum += across[(Math.min(last, Math.max(first, y + tap)) - first) * boxWidth + x - left] * softening[tap + 2]
        }
        out[y * width + x] = Math.round(sum)
      }
    }
  }
  return out
}

/**
 * Reads the light map `map`, at the size of `picture` and laid over black (see {@link overBlack}), into two strings of bulbs taking turns and, if at least `settings.agreement` of them agree with the picture, the textures the blinking material reads.
 * The bulbs are the shapes at least `floor` bright in their brightest channel, a bulb’s pieces merged (see {@link mergePieces}), but for specks under `speck` times the median bulb; the strings two-color their minimum spanning tree, so neighbors alternate. Each bulb shines in the color it was drawn, and agrees if its border runs along an outline of the picture (see {@link outlineContrast}).
 */
export function readLightMap(picture: Pixels, drawn: Pixels, settings: ReadingSettings): LightReading {
  const {width, height} = picture
  if (drawn.width !== width || drawn.height !== height) {
    throw new RangeError(`The light map is ${drawn.width} × ${drawn.height}, the picture ${width} × ${height}.`)
  }
  const map = overBlack(drawn)
  const found = mergePieces(shapesOf(brightest(map), width, height, settings.floor))
  const bulbs = bulbsOf(found.shapes, settings.speck)
  const sides = alternate(bulbs)
  const edges = edgeStrength(picture)
  let agreeing = 0
  const lights: Array<Color> = []
  for (const bulb of bulbs) {
    if (outlineContrast(bulb, found.pixels, edges, width, height) >= outlineThreshold) {
      agreeing++
    }
    lights.push(drawnLight(bulb, found.pixels, map))
  }
  const medianArea = bulbs.length ? median(bulbs.map(bulb => bulb.area)) : 0
  const fieldScale = fieldScaleOf(medianArea)
  const members = [0, 1].map(string => bulbs.keys().filter(index => sides[index] === string).toArray())
  const summary: LightSummary = {
    width,
    height,
    fieldScale,
    bulbs: bulbs.length,
    a: members[0].length,
    b: members[1].length,
    specks: found.shapes.length - bulbs.length,
    medianArea,
    agreement: bulbs.length ? agreeing / bulbs.length : 0,
  }
  // Too few agree, as for a light map drawn for another composition, or there is nothing to light.
  if (!bulbs.length || summary.agreement < settings.agreement) {
    return summary
  }
  const size = width * height
  const masks = members.map(indices => {
    const mask = new Uint8Array(size)
    for (const index of indices) {
      const bulb = bulbs[index]
      for (let at = bulb.start; at < bulb.start + bulb.area; at++) {
        mask[found.pixels[at]] = 255
      }
    }
    return soften(mask, width, height, indices.map(index => bulbs[index]))
  })
  const fields = members.map(indices => glowField({
    pixels: found.pixels,
    shapes: indices.map(index => bulbs[index]),
  }, indices.map(index => lights[index]), width, height, settings.blend, fieldScale))
  const depths = depthsOf({
    pixels: found.pixels,
    shapes: bulbs,
  }, width, height)
  const maskTexture = new Uint8Array(size * 4)
  for (let pixel = 0; pixel < size; pixel++) {
    const offset = pixel * 4
    maskTexture[offset] = masks[0][pixel]
    maskTexture[offset + 1] = masks[1][pixel]
    maskTexture[offset + 2] = depths[pixel]
    maskTexture[offset + 3] = 255
  }
  const [lightsA, lightsB] = fields.map(field => {
    const texture = new Uint8Array(field.width * field.height * 4)
    for (let cell = 0; cell < field.distance.length; cell++) {
      texture[cell * 4] = field.light[cell * 3]
      texture[cell * 4 + 1] = field.light[cell * 3 + 1]
      texture[cell * 4 + 2] = field.light[cell * 3 + 2]
      texture[cell * 4 + 3] = field.distance[cell]
    }
    return texture
  })
  return {
    ...summary,
    textures: {
      masks: maskTexture,
      lightsA,
      lightsB,
    },
  }
}

/**
 * Which of an answer’s images is the light map and which the picture, by each one’s share of nearly black pixels (see {@link blackShare}): the light map is the blackest image if it is at least {@link mapBlackness} black; the picture is the last other image before it, as the model draws the picture first, else the first other one.
 * -1 for neither.
 */
export function rolesOf(shares: ReadonlyArray<number>) {
  const blackest = shares.reduce((best, share, index) => (best === -1 || share > shares[best] ? index : best), -1)
  const map = blackest !== -1 && shares[blackest] >= mapBlackness ? blackest : -1
  const others = shares.keys().filter(index => index !== map).toArray()
  const picture = others.findLast(index => index < map) ?? others.at(0) ?? -1
  return {
    map,
    picture,
  }
}
