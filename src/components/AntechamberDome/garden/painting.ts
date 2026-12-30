import type {Brush} from '../drawing.ts'

import StableRandom from 'stable-random'

import {around, gradient, paint, path, spot, turn} from '../drawing.ts'
import {bloom, gold, indigo, ink, ivory, jade, leaf, poppy, teal} from './flowers.ts'

export function vault(ctx: Brush) {
  ctx.fillStyle = ivory
  ctx.fillRect(0, -0.1, 24, 4.4)
  for (let i = 0; i <= 12; i++) {
    around(ctx, 2 * i, 0, 0, () => pier(ctx, i % 12))
    around(ctx, 2 * i + 1, 0, 0, () => {
      arcade(ctx)
      crest(ctx)
    })
  }
  for (const y of [0.212, 4.05]) {
    path(ctx, [[0, y], [24, y]], undefined, ink, 0.33)
    path(ctx, [[0, y], [24, y]], undefined, teal, 0.24)
    for (let i = 0; i < 120; i++) {
      const x = 0.2 * i
      path(ctx, [[x, y], [x + 0.1, y + 0.096], [x + 0.2, y], [x + 0.1, y - 0.096]], i % 2 ? jade : gold, ivory)
    }
  }
  tiles(ctx, 24, 4.2)
}

export function ceiling(ctx: Brush) {
  ctx.fillStyle = ivory
  ctx.fillRect(-3, -0.18, 6, 3.36)
  for (const side of [-1, 1]) {
    around(ctx, 0, 0, 0, () => {
      ctx.scale(side, 1)
      path(ctx, [[0, 0.32], [2.9, 3.22]], undefined, teal, 0.176)
      path(ctx, [[0, 0.32], [2.9, 3.22]], undefined, ivory, 0.026)
      for (let i = 0; i < 6; i++) {
        const x = 0.361 + 0.149 * i
        const y = 1.39 + 0.143 * i
        leaf(ctx, x - 0.25, y - 0.23, -turn / 4 + 0.39, 0.55, 0.094, i % 2 ? jade : teal)
      }
      bloom(ctx, 0.64, 1.306, 0.187, 6, indigo)
      leaf(ctx, 0.11, 1.11, -0.5, 0.598, 0.112, teal)
    })
  }
  bloom(ctx, 0, 1.121, 0.432, 10, poppy)
  around(ctx, -3, 0, 0, () => tiles(ctx, 6, 3.17))
}

export function blade(ctx: Brush) {
  ctx.fillStyle = gradient(ctx, 0, 1.7, ink, teal, jade, teal, ink)
  ctx.fillRect(-0.58, -0.1, 1.16, 1.91)
  for (const side of [-1, 1]) {
    around(ctx, 0, 0, 0, () => {
      ctx.scale(side, 1)
      for (const x of [0.426, 0.462]) {
        path(ctx, [[x, 0], [x, 1.7]], undefined, gold, 0.014)
      }
      leaf(ctx, 0, 0.36, -0.44, 0.774, 0.121, indigo)
    })
  }
  leaf(ctx, 0, 0.55, 0, 0.86, 0.16, ivory)
  bloom(ctx, 0, 0.415, 0.24, 7, poppy, ivory)
}

function scroll(ctx: Brush, reverse: boolean) {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(-0.046, 0.27, 0.42, 0.29, 0.32, 0.58)
  ctx.bezierCurveTo(0.26, 0.79, 0.02, 0.67, 0.12, 0.54)
  paint(ctx, undefined, ink, 0.032)
  paint(ctx, undefined, teal, 0.014)
  leaf(ctx, 0.075, 0.21, -1.1, 0.304, 0.071, reverse ? jade : teal)
  leaf(ctx, 0.047, 0.17, 0.57, 0.33, 0.083, reverse ? teal : jade)
  leaf(ctx, 0.298, 0.41, 0.83, 0.198, 0.056, indigo)
  leaf(ctx, 0.309, 0.62, -0.165, 0.21, 0.066, teal)
  bloom(ctx, 0.163, 0.554, 0.126, 6, reverse ? poppy : indigo)
}
/** A split palmette climbs each of the piers, changing handedness at each fork. */
function pier(ctx: Brush, bay: number) {
  ctx.beginPath()
  ctx.moveTo(0, 0.29)
  ctx.bezierCurveTo(-0.39, 1, 0.27, 1.73, 0, 2.45)
  paint(ctx, undefined, ink, 0.047)
  paint(ctx, undefined, jade, 0.022)
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.23) / 6.4
    const x = 3 * t * (1 - t) * (0.27 * t - 0.39 * (1 - t))
    const side = i % 2 ? -1 : 1
    around(ctx, x, 0.29 + t * 2.16, Math.sin(bay + i) * 0.046, () => {
      ctx.scale(side * (0.95 - side * 2.2 * x), 1)
      scroll(ctx, Boolean((bay + i) % 2))
    })
  }
  for (const side of [-1, 1]) {
    around(ctx, 0, 2.33, 0, () => {
      ctx.scale(side, 1)
      leaf(ctx, 0.09, 0.36, -1.17, 0.464, 0.109, teal)
      leaf(ctx, 0.12, 0.41, -0.59, 0.46, 0.108, jade)
      leaf(ctx, 0.12, 0.44, -0.14, 0.515, 0.08, indigo)
      leaf(ctx, 0.27, 0.18, -1.05, 0.334, 0.071, jade)
    })
  }
  bloom(ctx, 0, 2.58, 0.275, bay % 2 ? 9 : 8, [poppy, indigo, poppy, poppy][bay % 4])
  bloom(ctx, 0, 3.08, 0.147, 6 + bay % 3, indigo)
}
function arcade(ctx: Brush) {
  for (const side of [1, -1]) {
    around(ctx, 0, 0, 0, () => {
      ctx.scale(side, 1)
      ctx.beginPath()
      ctx.moveTo(0.5, 0.35)
      ctx.lineTo(0.5, 1.97)
      ctx.bezierCurveTo(0.5, 2.39, 0.39, 2.48, 0, 2.873)
      paint(ctx, undefined, ink, 0.19)
      paint(ctx, undefined, jade, 0.133)
      paint(ctx, undefined, teal, 0.091)
      paint(ctx, undefined, ivory, 0.018)
      for (let j = 0; j < 9; j++) {
        spot(ctx, 0.5, 0.46 + j * 0.194, 0.041, gold, ink, 0.018)
      }
    })
  }
}
function crest(ctx: Brush) {
  ctx.beginPath()
  ctx.moveTo(-1, 4.4)
  ctx.lineTo(-1, 3.51)
  ctx.bezierCurveTo(-0.69, 3.12, -0.36, 3.42, 0, 2.879)
  ctx.bezierCurveTo(0.36, 3.42, 0.69, 3.12, 1, 3.51)
  ctx.lineTo(1, 4.4)
  ctx.fillStyle = gradient(ctx, 2.92, 4.13, ink, indigo, teal)
  ctx.fill()
  paint(ctx, undefined, ink, 0.103)
  paint(ctx, undefined, jade, 0.07)
  paint(ctx, undefined, ivory, 0.026)
  for (const side of [-1, 1]) {
    around(ctx, 0, 3.11, 0, () => {
      ctx.scale(side, 1)
      for (let k = 0; k < 4; k++) {
        ctx.beginPath()
        ctx.moveTo(0.012, 0)
        ctx.bezierCurveTo(0.17, 0.33 + 0.11 * k, 0.34 + 0.17 * k, 0.21 + 0.063 * k, 0.91 - 0.21 * k, 0.79)
        ctx.quadraticCurveTo(0.4 - 0.08 * k, 0.67, 0.012, 0)
        paint(ctx, k % 2 ? teal : jade, ivory, 0.013)
      }
      spot(ctx, 0.713, 0.399, 0.053, gold, ink)
    })
  }
  bloom(ctx, 0, 3.623, 0.211, 7, poppy, ivory)
}
/** Painted over square tiles with small differences in the firing from piece to piece. */
function tiles(ctx: Brush, width: number, height: number) {
  const random = new StableRandom({seed: 'kiln'})
  for (let j = 0; j < height * 3.4; j++) {
    for (let i = 0; i < width * 3; i++) {
      const x = i / 3
      const y = j * 0.3
      ctx.fillStyle = random.next().rollBoolean() ? '#432a13' : '#f8ffe9'
      ctx.globalAlpha = random.next().roll() * 0.092
      ctx.fillRect(x, y, 1 / 3, 0.3)
      ctx.globalAlpha = 1
    }
  }
  for (const [shift, color] of [[0.006, '#fffce79e'], [0, '#26131494']] as const) {
    for (let i = 0; i <= width * 3; i++) {
      const x = i / 3 + shift
      path(ctx, [[x, 0], [x, height]], undefined, color, 0.006)
    }
    for (let j = 0; j <= height * 3.4; j++) {
      const y = j * 0.3 + shift
      path(ctx, [[0, y], [width, y]], undefined, color, 0.007)
    }
  }
}
