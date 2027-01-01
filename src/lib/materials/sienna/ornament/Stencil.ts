import distanceField from './distanceField.ts'

/** a cubic Bézier: its start, both control points and its end */
export type Curve = readonly [x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number]

/** how many texels the drawing goes on beyond every edge of the die, so nothing that follows sees where it ends */
const margin = 48
const radians = Math.PI / 180

type StencilOptions = {
  /** the texels of the die */
  height: number
  /** the lengths the die covers, in the unit of the drawing */
  spanX: number
  spanY: number
  width: number
}

/**
 * A sheet that shapes are cut out of, for a worker to turn into a die: y points up, lengths are in whatever unit the spans are given in, and only what is covered counts, not its color. Paths are given as in SVG.
 */
export default class Stencil {
  readonly ctx: OffscreenCanvasRenderingContext2D
  readonly #height: number
  readonly #width: number

  constructor({height, spanX, spanY, width}: StencilOptions) {
    this.#width = width + 2 * margin
    this.#height = height + 2 * margin
    const canvas = new OffscreenCanvas(this.#width, this.#height)
    this.ctx = canvas.getContext('2d', {willReadFrequently: true})!
    this.ctx.lineCap = 'round'
    this.ctx.lineJoin = 'round'
    // Row 0 is the bottom of the die, v = 0, so up is down the canvas and nothing has to be flipped.
    this.ctx.translate(margin, margin)
    this.ctx.scale(width / spanX, height / spanY)
  }

  /** Draws the same thing again, mirrored about the vertical axis. */
  both(draw: () => void) {
    draw()
    this.place(0, 0, draw, 0, -1, 1)
  }

  /** A stroke that swells and tapers like a brush’s, from the first width over the second in its middle to the third. */
  brush([x0, y0, x1, y1, x2, y2, x3, y3]: Curve, [from, middle, to]: readonly [number, number, number]) {
    const steps = 48
    const left: Array<string> = []
    const right: Array<string> = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const r = 1 - t
      const x = r ** 3 * x0 + 3 * r * r * t * x1 + 3 * r * t * t * x2 + t ** 3 * x3
      const y = r ** 3 * y0 + 3 * r * r * t * y1 + 3 * r * t * t * y2 + t ** 3 * y3
      const dx = r * r * (x1 - x0) + 2 * r * t * (x2 - x1) + t * t * (x3 - x2)
      const dy = r * r * (y1 - y0) + 2 * r * t * (y2 - y1) + t * t * (y3 - y2)
      const half = (r * r * from + 2 * r * t * (2 * middle - (from + to) / 2) + t * t * to) / 2 / Math.max(1e-6, Math.hypot(dx, dy))
      left.push(`${x - dy * half} ${y + dx * half}`)
      right.unshift(`${x + dy * half} ${y - dx * half}`)
    }
    this.fill(`M${[...left, ...right].join('L')}Z`)
    this.dot(x0, y0, from / 2)
    this.dot(x3, y3, to / 2)
  }

  /** Cuts a line back out of what is there. */
  cut(path: string, width: number) {
    this.#cutting(() => this.line(path, width))
  }

  /** Cuts a shape back out of what is there. */
  cutout(path: string) {
    this.#cutting(() => this.fill(path))
  }

  dot(x: number, y: number, rx: number, ry = rx, degrees = 0) {
    this.ctx.beginPath()
    this.ctx.ellipse(x, y, rx, ry, degrees * radians, 0, 2 * Math.PI)
    this.ctx.fill()
  }

  /** Cuts an oval back out of what is there. */
  drill(x: number, y: number, rx: number, ry = rx, degrees = 0) {
    this.#cutting(() => this.dot(x, y, rx, ry, degrees))
  }

  fill(path: string) {
    this.ctx.fill(new Path2D(path))
  }

  line(path: string, width: number) {
    this.ctx.lineWidth = width
    this.ctx.stroke(new Path2D(path))
  }

  /** Lays a shape over what is there, with a gap of the given width around it that keeps them apart. */
  over(path: string, gap: number) {
    this.cut(path, gap * 2)
    this.cutout(path)
    this.fill(path)
  }

  place(x: number, y: number, draw: () => void, degrees = 0, sx = 1, sy = sx) {
    this.ctx.save()
    this.ctx.translate(x, y)
    this.ctx.rotate(degrees * radians)
    this.ctx.scale(sx, sy)
    draw()
    this.ctx.restore()
  }

  /** How far every texel of the die is from the nearest edge, in texels, positive on what is covered. */
  read() {
    const {data} = this.ctx.getImageData(0, 0, this.#width, this.#height)
    const coverage = new Float32Array(this.#width * this.#height)
    for (let i = 0; i < coverage.length; i++) {
      coverage[i] = data[i * 4 + 3] / 255
    }
    const field = distanceField(coverage, this.#width, this.#height)
    const width = this.#width - 2 * margin
    const height = this.#height - 2 * margin
    const die = new Float32Array(width * height)
    for (let y = 0; y < height; y++) {
      const start = (y + margin) * this.#width + margin
      die.set(field.subarray(start, start + width), y * width)
    }
    return die
  }

  #cutting(draw: () => void) {
    this.ctx.globalCompositeOperation = 'destination-out'
    draw()
    this.ctx.globalCompositeOperation = 'source-over'
  }
}
