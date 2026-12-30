import type {Brush} from '../drawing.ts'

import {around, gradient, jewel, lead, paint, path} from '../drawing.ts'
import {bloom, poppy} from './flowers.ts'

const dark = '#12687d'
const blue = '#266ccd'
const aqua = '#41cbbe'
const amber = '#ffa941'
const red = '#ee3046'
const green = '#60af4d'
const pale = '#ffe694'

/** A different specimen in each lancet, the leaves cut from green and blue flashed glass. */
export default function glass(ctx: Brush, index: number) {
  ctx.scale(1, 0.43)
  const [outside, foot, head] = [[blue, dark, pale], [red, aqua, amber], [dark, green, pale], [amber, dark, aqua]][index % 4]
  ctx.fillStyle = gradient(ctx, -2.35, 2.3, foot, head, aqua)
  ctx.fillRect(-1.06, -2.5, 2.12, 5)
  for (let k = -6; k <= 6; k++) {
    const y = k * 0.412
    for (const sign of [-1, 1]) {
      path(ctx, [[-1, y - sign], [1, y + sign]], undefined, lead, 0.023)
    }
  }
  for (const side of [-1, 1]) {
    around(ctx, 0, 0, 0, () => {
      ctx.scale(side, 1)
      ctx.beginPath()
      ctx.moveTo(0.82, -2.5)
      ctx.lineTo(0.82, 0.68)
      ctx.quadraticCurveTo(0.72, 1.33, 0, 1.77)
      ctx.lineTo(0, 2.44)
      ctx.lineTo(1.05, 2.44)
      ctx.lineTo(1.05, -2.5)
      paint(ctx, outside, lead, 0.046)
      for (let i = 0; i < 10; i++) {
        jewel(ctx, 0.922, i * 0.318 - 2.088, 0.081, i % 2 ? head : foot, 0.033)
      }
      for (let k = 0; k < 3; k++) {
        const y = -2.3 + k * 0.474 + side * 0.17
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.bezierCurveTo(0.43, y + 0.17, 0.64, y + 0.56, 0.71, y + 1.22)
        ctx.bezierCurveTo(0.35, y + 0.83, 0.05, y + 1, 0, y)
        paint(ctx, gradient(ctx, y, y + 1.22, dark, k % 2 ? green : aqua, pale), lead, 0.045)
        path(ctx, [[0, y], [0.285, y + 0.573], [0.71, y + 1.22]], undefined, lead, 0.023)
      }
    })
  }
  const y = 0.44 + Math.sin(index * 2.2) * 0.173
  path(ctx, [[0, -2.4], [0, y]], undefined, lead, 0.14)
  path(ctx, [[0, -2.4], [0, y]], undefined, green, 0.059)
  const tone = [red, poppy, '#ee5f28', '#903798'][index % 4]
  if (index % 3 === 1) {
    tulip(ctx, y, tone)
  } else if (index % 3 === 2) {
    for (const side of [-1, 1]) {
      path(ctx, [[0, -0.8], [0.37 * side, 0]], undefined, lead, 0.08)
      path(ctx, [[0, -0.8], [0.37 * side, 0]], undefined, green, 0.035)
      bloom(ctx, 0.37 * side, 0, 0.401, 6, tone, lead)
    }
    path(ctx, [[0, 0], [0, 0.71]], undefined, lead, 0.067)
    bloom(ctx, 0, y + 0.346, 0.528, 7, tone, lead)
  } else {
    bloom(ctx, 0, y, 0.769, 6 + index % 4, tone, lead)
    jewel(ctx, 0, y, 0.231, amber, 0.04)
  }
  jewel(ctx, 0, 1.866, 0.193, red, 0.036)
}

/** A pointed crown of petals around the upright central one. */
function tulip(ctx: Brush, y: number, tone: string) {
  around(ctx, 0, y, 0, () => {
    for (let k = 0; k < 5; k++) {
      const x = [0, -0.65, 0.65, -0.41, 0.41][k]
      const reach = [1.01, 0.47, 0.47, 0.75, 0.75][k]
      const w = k < 3 ? 0.525 : 0.381
      ctx.beginPath()
      ctx.moveTo(0, -0.651)
      ctx.bezierCurveTo(x + w * 0.7, -0.62, x + w * 0.7, 0.15, x, reach)
      ctx.bezierCurveTo(x - w * 0.7, 0.15, x - w * 0.7, -0.62, 0, -0.651)
      paint(ctx, gradient(ctx, -0.651, reach, k < 3 ? tone : '#761847', k < 3 ? amber : tone, k < 3 ? pale : red), lead, 0.044)
    }
    jewel(ctx, 0, -0.314, 0.176, amber, 0.047)
  })
}
