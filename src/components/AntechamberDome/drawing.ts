/** either thread’s canvas */
export type Brush = Omit<OffscreenCanvasRenderingContext2D, 'canvas'>
export type Ink = CanvasGradient | string
export type Point = readonly [number, number]
export const turn = 2 * Math.PI

export function around(ctx: Brush, x: number, y: number, angle: number, draw: () => void) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  draw()
  ctx.restore()
}

export function paint(ctx: Brush, fill?: Ink, line?: Ink, weight = 0.012) {
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (line) {
    ctx.strokeStyle = line
    ctx.lineWidth = weight
    ctx.stroke()
  }
}

export function path(ctx: Brush, points: ReadonlyArray<Point>, fill?: Ink, line?: Ink, weight?: number) {
  ctx.beginPath()
  for (const [x, y] of points) {
    ctx.lineTo(x, y)
  }
  if (fill) {
    ctx.closePath()
  }
  paint(ctx, fill, line, weight)
}

export function spot(ctx: Brush, x: number, y: number, r: number, fill?: Ink, line?: Ink, weight?: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, turn)
  paint(ctx, fill, line, weight)
}

export function wash(ctx: Brush, x: number, y: number, r: number, color: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, `${color.slice(0, 7)}00`)
  spot(ctx, x, y, r, light)
}

export function gradient(ctx: Brush, bottom: number, top: number, ...colors: Array<string>) {
  const ramp = ctx.createLinearGradient(0, bottom, 0, top)
  for (const [i, color] of colors.entries()) {
    ramp.addColorStop(i / (colors.length - 1), color)
  }
  return ramp
}

export function compass(ctx: Brush, x: number, y: number, points: number, outer: number, inner: number, fill: Ink, line?: Ink, weight?: number) {
  path(ctx, Array.from({length: points * 2}, (_, i) => {
    const angle = Math.PI * i / points
    const r = i % 2 ? inner : outer
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r]
  }), fill, line, weight)
}

/** A leaded jewel, lightest just inside its seam. */
export const lead = '#161329'
export function jewel(ctx: Brush, x: number, y: number, r: number, color: string, width: number) {
  const round = ctx.createRadialGradient(x - r * 0.27, y + r * 0.28, 0, x, y, r)
  round.addColorStop(0, '#fff3bb')
  round.addColorStop(0.47, color)
  round.addColorStop(0.8, `${color}bd`)
  round.addColorStop(1, '#571e39')
  spot(ctx, x, y, r, round, lead, width)
}
