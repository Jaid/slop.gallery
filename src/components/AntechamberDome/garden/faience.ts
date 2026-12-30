import type {Brush} from '../drawing.ts'

import {bladeCenter, corner, cornerScale, height, margin, paper, span} from '../sheet.ts'
import {blade, ceiling, vault} from './painting.ts'

/** the texels of the sheet */
export const size = {
  width: 4096,
  height: 1280,
} as const

/** The painted sheet of the dome’s enamel, an unbroken drawing all the way around, with a second strip for the squared-off corners. Painted by a worker, which takes about as long as uploading it would hold up the page. */
export default function faience() {
  const {width, height: rows} = size
  const canvas = new OffscreenCanvas(width, rows)
  const context = canvas.getContext('2d', {
    alpha: false,
    willReadFrequently: true,
  })!
  const ctx: Brush = context
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Its coordinates are in meters, increasing upward.
  ctx.scale(width / span, rows / paper)
  ctx.translate(0, margin)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, -margin, span, height + 2 * margin)
  ctx.clip()
  vault(ctx)
  ctx.restore()
  ctx.save()
  ctx.translate(3, corner)
  ctx.scale(1, cornerScale)
  ceiling(ctx)
  ctx.restore()
  ctx.translate(bladeCenter, corner)
  blade(ctx)
  const {data} = context.getImageData(0, 0, width, rows)
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}
