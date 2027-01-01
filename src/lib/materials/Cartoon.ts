type Thread = readonly [color: string, width: number]
const radians = Math.PI / 180

/** A weaver’s cartoon, which draws every motif once, with as many nested outlines as it needs. */
export default class Cartoon {
  constructor(readonly ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) {
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
  }

  /** Draws the same thing again, mirrored about the vertical axis. */
  both(draw: () => void) {
    draw()
    this.place(0, 0, draw, 0, -1, 1)
  }

  oval(x: number, y: number, rx: number, ry: number, dye: string | null, ...outlines: Array<Thread>) {
    const path = new Path2D
    path.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
    this.path(path, dye, ...outlines)
  }

  path(shape: Path2D | string, dye: string | null, ...outlines: Array<Thread>) {
    const path = typeof shape === 'string' ? new Path2D(shape) : shape
    if (dye) {
      this.ctx.fillStyle = dye
      this.ctx.fill(path)
    }
    for (const [ink, width] of outlines) {
      this.ctx.lineWidth = width
      this.ctx.strokeStyle = ink
      this.ctx.stroke(path)
    }
  }

  place(x: number, y: number, draw: () => void, degrees = 0, sx = 1, sy = sx) {
    this.ctx.save()
    this.ctx.translate(x, y)
    this.ctx.rotate(degrees * radians)
    this.ctx.scale(sx, sy)
    draw()
    this.ctx.restore()
  }

  /** Draws something `count` times round the middle. */
  turn(count: number, draw: (index: number) => void) {
    for (let i = 0; i < count; i++) {
      this.place(0, 0, () => draw(i), 360 * i / count)
    }
  }
}
