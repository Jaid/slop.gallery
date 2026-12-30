export type RugPattern = {
  /** how many designs take turns down the hall */
  designs: number
  draw: (pattern: Cartoon, design: number) => void
  /** length of the knotted warp ends in meters */
  fringe: number
  name: string
  /** meters, over the boards */
  thickness: number
}

/** The weaver’s full-size pattern, in centimeters about the center of the rug. */
export default class Cartoon {
  private readonly patterns = new Map<string, Path2D>

  constructor(readonly pen: CanvasRenderingContext2D) {}

  dot(x: number, y: number, radius: number, fill: string, stroke?: string, weight?: number) {
    const circle = new Path2D
    circle.arc(x, y, radius, 0, 2 * Math.PI)
    this.path(circle, fill, stroke, weight)
  }

  /** Lay in the next ground from the outer edges (the ends can have deeper borders). */
  ground(inset: number, dye: string, end = inset) {
    this.pen.fillStyle = dye
    this.pen.fillRect(inset - 100, end - 170, 200 - inset * 2, 340 - end * 2)
  }

  mirror(draw: () => void, both = false) {
    for (const x of [-1, 1]) {
      this.put(0, 0, draw, 0, x, 1)
      if (both) {
        this.put(0, 0, draw, 0, x, -1)
      }
    }
  }

  path(outline: Path2D | string, fill: string | null, stroke?: string, weight = 1) {
    const {pen} = this
    const shape = typeof outline === 'string' ? this.patterns.getOrInsertComputed(outline, data => new Path2D(data)) : outline
    if (fill) {
      pen.fillStyle = fill
      pen.fill(shape)
    }
    if (stroke) {
      pen.lineWidth = weight
      pen.strokeStyle = stroke
      pen.stroke(shape)
    }
  }

  /** Place a motif. A negative scale turns the pattern over. */
  put(x: number, y: number, draw: () => void, angle = 0, width = 1, height = width) {
    const {pen} = this
    pen.save()
    pen.translate(x, y)
    pen.rotate(angle)
    pen.scale(width, height)
    draw()
    pen.restore()
  }

  rotate(count: number, draw: (i: number) => void) {
    for (let i = 0; i < count; i++) {
      this.put(0, 0, () => draw(i), i * Math.PI * 2 / count)
    }
  }
}
