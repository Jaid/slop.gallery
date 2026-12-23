import type {Node} from 'three/webgpu'

import {float, texture, vec2} from 'three/tsl'
import {ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RedFormat} from 'three/webgpu'

/** how letters are drawn over their skeletons, in heights of a capital */
export type LetterStyle = {
  /** how much thinner strokes along the pen are than those across it, 0 for a round-ended engraver’s line of one width */
  contrast?: number
  serifs?: boolean
  /** space between letters on top of their own */
  tracking?: number
  /** half the width of the boldest strokes */
  weight?: number
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>
type Point = readonly [x: number, y: number]
type Glyph = readonly [advance: number, ...strokes: ReadonlyArray<ReadonlyArray<Point>>]

type Segment = readonly [ax: number, ay: number, bx: number, by: number, half: number]

/** Points along an ellipse from one angle to another, in degrees. */
const bow = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Array<Point> => {
  const steps = Math.max(4, Math.ceil(Math.abs(to - from) / 14))
  return Array.from({length: steps + 1}, (_, i) => {
    const a = (from + (to - from) * i / steps) * Math.PI / 180
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]
  })
}
const stem = (x: number, from = 0, to = 1): Array<Point> => [[x, from], [x, to]]
const bar = (y: number, from: number, to: number): Array<Point> => [[from, y], [to, y]]
const charactersOf = (text: string) => text.match(/./gu) ?? []
/** The skeletons of capitals and figures, a capital one unit high on its baseline. */
const skeletons: Partial<Record<string, Glyph>> = {
  ' ': [0.36],
  A: [0.8, [[0.03, 0], [0.4, 1]], [[0.4, 1], [0.77, 0]], bar(0.34, 0.16, 0.64)],
  B: [0.68, stem(0.12), [[0.12, 1], [0.35, 1], ...bow(0.35, 0.765, 0.2, 0.235, 90, -90), [0.12, 0.53]], [[0.12, 0.53], [0.38, 0.53], ...bow(0.38, 0.265, 0.23, 0.265, 90, -90), [0.12, 0]]],
  C: [0.78, bow(0.43, 0.5, 0.37, 0.5, 46, 314)],
  D: [0.8, stem(0.12), [[0.12, 1], [0.32, 1], ...bow(0.32, 0.5, 0.4, 0.5, 90, -90), [0.12, 0]]],
  E: [0.62, stem(0.12), bar(1, 0.12, 0.55), bar(0.53, 0.12, 0.46), bar(0, 0.12, 0.58)],
  F: [0.58, stem(0.12), bar(1, 0.12, 0.55), bar(0.51, 0.12, 0.45)],
  G: [0.84, bow(0.43, 0.5, 0.37, 0.5, 48, 322), stem(0.74, 0.18, 0.44), bar(0.44, 0.54, 0.82)],
  H: [0.82, stem(0.12), stem(0.7), bar(0.52, 0.12, 0.7)],
  I: [0.32, stem(0.16)],
  J: [0.46, [[0.32, 1], [0.32, 0.22], ...bow(0.12, 0.22, 0.2, 0.22, 0, -115)]],
  K: [0.76, stem(0.12), [[0.66, 1], [0.13, 0.42]], [[0.3, 0.6], [0.72, 0]]],
  L: [0.58, stem(0.12), bar(0, 0.12, 0.55)],
  M: [0.96, stem(0.12), [[0.12, 1], [0.48, 0.12]], [[0.48, 0.12], [0.84, 1]], stem(0.84)],
  N: [0.84, stem(0.12), [[0.12, 1], [0.72, 0]], stem(0.72)],
  O: [0.86, bow(0.43, 0.5, 0.37, 0.5, 90, 450)],
  P: [0.64, stem(0.12), [[0.12, 1], [0.35, 1], ...bow(0.35, 0.74, 0.23, 0.26, 90, -90), [0.12, 0.48]]],
  Q: [0.86, bow(0.43, 0.5, 0.37, 0.5, 90, 450), [[0.48, 0.2], [0.84, -0.16]]],
  R: [0.72, stem(0.12), [[0.12, 1], [0.35, 1], ...bow(0.35, 0.74, 0.23, 0.26, 90, -90), [0.12, 0.48]], [[0.34, 0.48], [0.7, 0]]],
  S: [0.62, [...bow(0.31, 0.755, 0.2, 0.245, 32, 270), ...bow(0.31, 0.255, 0.22, 0.255, 90, -148)]],
  T: [0.7, stem(0.35), bar(1, 0.03, 0.67)],
  U: [0.82, [[0.12, 1], [0.12, 0.3], ...bow(0.41, 0.3, 0.29, 0.3, 180, 360), [0.7, 1]]],
  V: [0.78, [[0.02, 1], [0.39, 0]], [[0.39, 0], [0.76, 1]]],
  W: [1.12, [[0.02, 1], [0.3, 0]], [[0.3, 0], [0.56, 0.86]], [[0.56, 0.86], [0.82, 0]], [[0.82, 0], [1.1, 1]]],
  X: [0.76, [[0.05, 1], [0.7, 0]], [[0.7, 1], [0.05, 0]]],
  Y: [0.74, [[0.02, 1], [0.37, 0.47]], [[0.72, 1], [0.37, 0.47]], stem(0.37, 0, 0.47)],
  Z: [0.7, bar(1, 0.07, 0.62), [[0.62, 1], [0.05, 0]], bar(0, 0.05, 0.65)],
  0: [0.66, bow(0.33, 0.5, 0.26, 0.5, 90, 450)],
  1: [0.44, [[0.06, 0.8], [0.24, 1]], stem(0.24)],
  2: [0.64, [...bow(0.32, 0.72, 0.23, 0.28, 165, -34), [0.06, 0]], bar(0, 0.06, 0.58)],
  3: [0.62, bow(0.29, 0.755, 0.2, 0.245, 150, -90), bow(0.29, 0.26, 0.24, 0.26, 90, -150)],
  4: [0.68, stem(0.48), [[0.48, 1], [0.05, 0.3]], bar(0.3, 0.05, 0.65)],
  5: [0.62, bar(1, 0.14, 0.52), [[0.14, 1], [0.1, 0.54], ...bow(0.29, 0.32, 0.25, 0.32, 132, -148)]],
  6: [0.64, [[0.5, 0.97], ...bow(0.52, 0.36, 0.46, 0.62, 112, 178)], bow(0.32, 0.31, 0.25, 0.31, 90, 450)],
  7: [0.6, bar(1, 0.05, 0.56), [[0.56, 1], [0.2, 0]]],
  8: [0.64, bow(0.32, 0.755, 0.2, 0.245, 90, 450), bow(0.32, 0.26, 0.25, 0.26, 90, 450)],
  9: [0.64, [[0.14, 0.03], ...bow(0.12, 0.64, 0.46, 0.62, -68, -2)], bow(0.32, 0.69, 0.25, 0.31, 90, 450)],
  '.': [0.26, [[0.13, 0.03], [0.13, 0.03]]],
  '·': [0.34, [[0.17, 0.48], [0.17, 0.48]]],
  '-': [0.44, bar(0.45, 0.08, 0.36)],
  '’': [0.24, [[0.14, 1], [0.09, 0.8]]],
  '†': [0.6, stem(0.3), bar(0.7, 0.06, 0.54)],
}
/** The pen strokes of a glyph: thick down and to the right, thin along the pen, with serifs where a straight stroke ends on the baseline or at the height of a capital. */
function strokesOf(character: string, x: number, {contrast, serifs, weight}: Required<LetterStyle>): Array<Segment> {
  const [, ...strokes] = skeletons[character]!
  const pen = 0.38
  return strokes.flatMap(points => {
    const straight = points.length === 2
    const segments = points.slice(1).flatMap(([bx, by], i): Array<Segment> => {
      const [ax, ay] = points[i]
      const length = Math.hypot(bx - ax, by - ay)
      if (!length) {
        return straight ? [[x + ax, ay, x + bx, by, weight * 1.5]] : []
      }
      const across = Math.abs(Math.sin(Math.atan2(by - ay, bx - ax) - pen))
      const half = weight * (1 - contrast * (1 - across ** 1.4))
      // Round ends stop short of the line, so letters stand level.
      const inset = (y: number) => (straight && (y === 0 || y === 1) ? half * 0.8 / length : 0)
      const [from, to] = [inset(ay), 1 - inset(by)]
      return [[x + ax + (bx - ax) * from, ay + (by - ay) * from, x + ax + (bx - ax) * to, ay + (by - ay) * to, half]]
    })
    if (!serifs || !straight) {
      return segments
    }
    const [[ax, ay], [bx, by]] = points
    if (Math.abs(by - ay) < 0.12) {
      // A level stroke ends in a small beak.
      const end = Math.max(ax, bx)
      const down = ay > 0.8 ? -1 : 1
      return ay < 0.9 && ay > 0.1 ? segments : [...segments, [x + end, ay, x + end + 0.015, ay + down * 0.16, weight * 0.32]]
    }
    return [...segments, ...points.flatMap(([px, py]): Array<Segment> => (py === 0 || py === 1 ? [[x + px - weight * 1.75, py, x + px + weight * 1.75, py, weight * 0.26]] : []))]
  })
}
/** how far from its strokes the distance of a letter is told, in heights of a capital */
const spread = 0.24
/** what is left free round a line of letters */
const margin = 0.24
/** The distances to the strokes, negative inside them, over `width` × `height` heights of a capital from the lower left corner at (`left`, `bottom`), as a texture. */
function distances(segments: ReadonlyArray<Segment>, left: number, bottom: number, width: number, height: number, density: number) {
  const columns = Math.ceil(width * density)
  const rows = Math.ceil(height * density)
  const pixels = new Uint8Array(columns * rows)
  const field = new Float32Array(columns * rows)
  field.fill(spread)
  const column = (x: number) => MathUtils.clamp(Math.round((x - left) / width * columns), 0, columns - 1)
  const row = (y: number) => MathUtils.clamp(Math.round((y - bottom) / height * rows), 0, rows - 1)
  // Every stroke only reaches the texels round it.
  for (const [ax, ay, bx, by, half] of segments) {
    const reach = half + spread
    const [dx, dy] = [bx - ax, by - ay]
    const squared = dx * dx + dy * dy
    for (let j = row(Math.min(ay, by) - reach); j <= row(Math.max(ay, by) + reach); j++) {
      const y = bottom + (j + 0.5) / rows * height
      for (let i = column(Math.min(ax, bx) - reach); i <= column(Math.max(ax, bx) + reach); i++) {
        const x = left + (i + 0.5) / columns * width
        const t = squared ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / squared)) : 0
        const distance = Math.hypot(x - ax - dx * t, y - ay - dy * t) - half
        const at = j * columns + i
        if (distance < field[at]) {
          field[at] = distance
        }
      }
    }
  }
  for (const [i, distance] of field.entries()) {
    pixels[i] = Math.round((Math.max(-spread, distance) / spread * 0.5 + 0.5) * 255)
  }
  const map = new DataTexture(pixels, columns, rows, RedFormat)
  map.name = 'Lettering'
  map.unpackAlignment = 1
  map.wrapS = ClampToEdgeWrapping
  map.wrapT = ClampToEdgeWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const styled = ({contrast = 0.72, serifs = true, tracking = 0.09, weight = 0.072}: LetterStyle): Required<LetterStyle> => ({
  contrast,
  serifs,
  tracking,
  weight,
})

/**
 * Lines of letters, each centered, as one distance field worked out once. `distance` takes a point in heights of a capital from the middle of the lines and the width of a pixel in the same unit, and gives the distance to the letters, negative inside them; it takes no derivatives, so it also works in a branch.
 */
export function lettering(text: ReadonlyArray<string> | string, {leading = 1.5, ...style}: LetterStyle & {leading?: number} = {}) {
  const look = styled(style)
  const lines = typeof text === 'string' ? [text] : text
  const lengths = lines.map(line => charactersOf(line).reduce((sum, character) => sum + skeletons[character]![0] + look.tracking, -look.tracking))
  const segments = lines.flatMap((line, row) => {
    let x = -lengths[row] / 2
    return charactersOf(line).flatMap(character => {
      const strokes = strokesOf(character, x, look)
      x += skeletons[character]![0] + look.tracking
      return strokes.map(([ax, ay, bx, by, half]): Segment => [ax, ay - row * leading, bx, by - row * leading, half])
    })
  })
  const width = Math.max(...lengths) + margin * 2
  const height = 1 + (lines.length - 1) * leading + margin * 2
  const density = Math.min(56, 1400 / width)
  const bottom = -(lines.length - 1) * leading - margin
  const map = distances(segments, -width / 2, bottom, width, height, density)
  return {
    /** how wide the longest line is and how high all of them, in heights of a capital */
    width: width - margin * 2,
    height: height - margin * 2,
    distance(p: Vec2, pixel: Float): Float {
      const at = p.div(vec2(width, height)).add(0.5)
      const level = pixel.mul(density).max(1).log2()
      const outside = at.sub(0.5).abs().sub(0.5).max(0).mul(vec2(width, height)).length()
      return texture(map, at.clamp(0, 1)).level(level).r.mul(2).sub(1).mul(spread).add(outside)
    },
  }
}

/** The figure of a whole number at a power of ten, 0 for its units. Halfway to the next number, so no division on the GPU can fall a hair short of a round one. */
export const figureOf = (value: Float, power: Float) => {
  const place = float(10).pow(power).round()
  const above = value.add(0.5).div(place).floor()
  return above.sub(above.add(0.5).div(10).floor().mul(10))
}
/** how much wider than high the cell of a single letter is */
const cell = 1.36
/** a sign drawn with lines: each a list of points in heights of the sign, its middle at 0.5 */
export type Sign = ReadonlyArray<ReadonlyArray<Point>>
/**
 * Single letters to be picked by their index in `characters`, each centered on its own middle. `distance` takes the index, a point in heights of a capital from the middle of the letter and the width of a pixel in the same unit.
 */
export function alphabet(characters: string, style: LetterStyle = {}) {
  const look = styled(style)
  const letters = charactersOf(characters)
  return picked(letters.flatMap((character, i) => strokesOf(character, (i + 0.5) * cell - skeletons[character]![0] / 2, look)), letters.length)
}
/** Signs of one’s own, drawn with a pen of one width `half` to either side, to be picked and set like the letters of an {@link alphabet}. */
export function signs(drawings: ReadonlyArray<Sign>, half = 0.04) {
  return picked(drawings.flatMap((lines, i) => lines.flatMap(points => points.slice(1).map(([bx, by], j): Segment => {
    const [ax, ay] = points[j]
    const x = (i + 0.5) * cell - 0.5
    return [x + ax, ay, x + bx, by, half]
  }))), drawings.length)
}
/** Points round a circle or a part of it, in degrees, for a {@link Sign}. */
export const ring = (cx: number, cy: number, r: number, from = 0, to = 360) => bow(cx, cy, r, r, from, to)
/** Cells side by side in one texture, each picked by its index. */
function picked(segments: ReadonlyArray<Segment>, count: number) {
  const width = count * cell
  const height = 1 + margin * 2
  const density = Math.min(56, 2000 / width)
  const map = distances(segments, 0, -margin, width, height, density)
  return {
    distance(index: Float, p: Vec2, pixel: Float): Float {
      const x = p.x.clamp(-cell / 2 + 0.02, cell / 2 - 0.02)
      const at = vec2(index.add(0.5).mul(cell).add(x).div(width), p.y.div(height).add(0.5))
      const level = pixel.mul(density).max(1).log2().min(3)
      const outside = vec2(p.x.abs().sub(cell / 2 - 0.02).max(0), p.y.abs().sub(height / 2).max(0)).length()
      return texture(map, at.clamp(0, 1)).level(level).r.mul(2).sub(1).mul(spread).add(outside).add(float(0))
    },
  }
}
