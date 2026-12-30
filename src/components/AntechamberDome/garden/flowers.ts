import type {Brush, Ink} from '../drawing.ts'

import {around, gradient, paint, spot, turn} from '../drawing.ts'

export const ink = '#113952'
export const teal = '#07777f'
export const jade = '#56beb3'
export const ivory = '#fff2ce'
export const poppy = '#d74628'
export const indigo = '#284792'
export const gold = '#ffbf58'

export function leaf(ctx: Brush, x: number, y: number, angle: number, length: number, width: number, color: Ink) {
  around(ctx, x, y, angle, () => {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(width, length * 0.3, width * 0.75, length * 0.6, 0, length)
    ctx.bezierCurveTo(0, length * 0.72, -width * 1.2, length * 0.54, 0, 0)
    paint(ctx, color, ink, 0.013)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(0.13 * width, length * 0.52, 0, length * 0.72)
    paint(ctx, undefined, ivory, 0.009)
  })
}

/** A rosette of curled, double-dipped petals. */
export function bloom(ctx: Brush, x: number, y: number, r: number, count: number, color: string, outline = ink) {
  around(ctx, x, y, x + y, () => {
    for (let k = 0; k < count; k++) {
      around(ctx, 0, 0, turn * k / count, () => {
        const l = r * (0.92 + 0.08 * Math.cos(9 * k))
        const w = l * 3 / count
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(-w * 1.45, l * 0.48, -1.3 * w, l * 1.04, 0, l)
        ctx.bezierCurveTo(w, l, w, l * 0.51, 0, 0)
        paint(ctx, gradient(ctx, 0, l, '#67172b', color, color, '#ffc65e'), outline, r * 0.077)
        ctx.beginPath()
        ctx.moveTo(0, l * 0.44)
        ctx.quadraticCurveTo(-w * 0.52, l * 0.54, -w * 0.44, l * 0.83)
        paint(ctx, undefined, '#ffeddc', r * 0.062)
      })
    }
    spot(ctx, 0, 0, r * 0.34, gold, outline, 0.08 * r)
    spot(ctx, 0, 0, r * 0.14, ink)
  })
}
