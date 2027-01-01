/** A weaver’s cartoon. On the rug, coordinates in millimeters from the chandelier, +y toward the vestibule. */
export type Design = {
  draw: (art: Cartoon) => void
  /** A ribbed flatweave instead of clipped pile. */
  flat?: boolean
  fringe: {
    color: number
    length: number
    spacing: number
  }
  /** Face height in meters, including the backing. */
  height: number
  name: string
  /** A quarter cartoon continues across both axes. The weaving, dye changes and wear never mirror. */
  quarter: boolean
}

type Thread = readonly [color: string, width: number]
const radians = Math.PI / 180

/** Draw a motif once, with as many nested outlines as it needs. */
export default class Cartoon {
  constructor(readonly ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) {
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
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
}
