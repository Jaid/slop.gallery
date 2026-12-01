import renderCanvasTexture from 'canvas-textures/three'
import hsl from 'okhsl'

import {corridorArcade as hall} from '#src/lib/gallery/corridor.ts'

import {columns, plateHeight, plateWidth, rows, transomIndex} from './fanlights.ts'

const width = 600
const height = 300
const lead = '#293836'
type Point = readonly [number, number]

/** The entire arcade’s backlit glass on one filtered texture; no transparent sorting, scene reads or extra lights per panel. */
export default function makeGinkgoGlass(anisotropy: number) {
  return renderCanvasTexture({
    name: 'Ginkgo cartoons',
    width: columns * plateWidth,
    height: rows * plateHeight,
    anisotropy,
    draw(ctx) {
      for (let index = 0; index <= transomIndex; index++) {
        ctx.save()
        ctx.translate(index % columns * plateWidth, Math.floor(index / columns) * plateHeight)
        ctx.scale(plateWidth / width, plateHeight / height)
        ctx.beginPath()
        ctx.rect(0, 0, width, height)
        ctx.clip()
        if (index === transomIndex) {
          transom(ctx)
        } else {
          cartoon(ctx, index)
        }
        ctx.restore()
      }
    },
  })
}

/** The softly scalloped rim, from one lobe to the other through the central notch. */
const leafTip = (t: number) => {
  const angle = t * 1.18
  const r = 0.92 + 0.12 * Math.sin(Math.abs(t) * Math.PI) - 0.24 * Math.exp(-Math.abs(t) * 13) + 0.025 * Math.cos(t * 29)
  return [Math.sin(angle) * r, -Math.cos(angle) * r] as const
}
/** A bilobed ginkgo blade. Each wedge is a separate cut of opalescent glass. The smaller forked lines are fired onto the pane, not lead as thick as the rim. */
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, tilt: number, hue: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.scale(size, size)
  for (let i = 0; i < 6; i++) {
    const a = i / 3 - 1
    const b = (i + 1) / 3 - 1
    const start = leafTip(a)
    const end = leafTip(b)
    const path = new Path2D
    path.moveTo(0, 0)
    path.quadraticCurveTo(start[0] * 0.22, start[1] * 0.55, ...start)
    for (let j = 1; j <= 10; j++) {
      path.lineTo(...leafTip(a + (b - a) * j / 10))
    }
    path.quadraticCurveTo(end[0] * 0.22, end[1] * 0.55, 0, 0)
    const light = 68 + 7 * Math.sin(i * 5 + tilt)
    const gradient = ctx.createLinearGradient(0, 0, end[0], end[1])
    gradient.addColorStop(0, hsl.css(hue + i, 59, light - 18))
    gradient.addColorStop(0.64, hsl.css(hue - i * 1.8, 77, light))
    gradient.addColorStop(1, hsl.css(hue - 7, 85, light + 6))
    ctx.fillStyle = gradient
    ctx.fill(path)
    ctx.strokeStyle = lead
    ctx.lineWidth = 0.021
    ctx.stroke(path)
    for (const fraction of [0.32, 0.67]) {
      const p = leafTip(a + (b - a) * fraction)
      ctx.beginPath()
      ctx.moveTo(start[0] * 0.13, start[1] * 0.39)
      ctx.quadraticCurveTo(p[0] * 0.45, p[1] * 0.71, ...p)
      ctx.strokeStyle = '#fff3c24d'
      ctx.lineWidth = 0.009
      ctx.stroke()
    }
  }
  ctx.restore()
}
/** A brass-cored came that doubles as a stem. Returns positions along its curve so every petiole actually grows out of the bough. */
function stem(ctx: CanvasRenderingContext2D, a: Point, b: Point, c: Point, weight: number) {
  ctx.beginPath()
  ctx.moveTo(...a)
  ctx.quadraticCurveTo(...b, ...c)
  ctx.lineWidth = weight
  ctx.strokeStyle = lead
  ctx.stroke()
  ctx.lineWidth = weight * 0.4
  ctx.strokeStyle = '#b29156'
  ctx.stroke()
  return (t: number): Point => [a[0] * (1 - t) ** 2 + b[0] * 2 * t * (1 - t) + c[0] * t ** 2, a[1] * (1 - t) ** 2 + b[1] * 2 * t * (1 - t) + c[1] * t ** 2]
}
/** From furled spring shoots to autumn fans on a thinning bough. */
function bough(ctx: CanvasRenderingContext2D, index: number, foliage: number) {
  const phase = index * 2.4
  const growth = 0.83 + Math.sin(index / 10 * Math.PI) * 0.31
  const shoot = (from: Point, dx: number, dy: number, size: number, tilt: number) => {
    const [x, y] = from
    const tip: Point = [x + dx, y + dy]
    stem(ctx, from, [x + dx * 0.8, y + dy * 0.2], tip, 2.5)
    leaf(ctx, ...tip, size * growth, tilt, foliage + 13 * Math.cos(x))
  }
  const leader = stem(ctx, [54, 305], [199, 251], [320 + 45 * Math.sin(phase), 81 + 10 * Math.cos(phase)], 6)
  const lateral = stem(ctx, leader(0.23), [291, 196], [487, 189 + 19 * Math.sin(phase)], 4.1)
  for (const [t, dx, dy, size, tilt] of [[0.28, -46, -46, 62, -0.75], [0.53, -29, -70, 72, -0.43], [0.79, 10, -31, 44, -0.17], [1, 13, -5, 39, 0.44]]) {
    // By the last light this shoot has shed its leaf.
    if (t !== 0.53 || index < 9) {
      shoot(leader(t), dx, dy, size, tilt + 0.15 * Math.cos(t + phase))
    }
  }
  for (const [t, dx, dy, size, tilt] of [[0.24, 16, -26, 43, 0.62], [0.54, 17, -33, 54, 0.28], [0.82, 16, -37, 46, 0.36], [1, 11, -9, 40, 0.88]]) {
    if (t !== 0.82 || index > 1 && index < 8) {
      shoot(lateral(t), dx, dy, size, tilt + 0.17 * Math.cos(t + phase))
    }
  }
  for (let i = 7; i <= index; i++) {
    ctx.save()
    ctx.translate(176 + (i - 7) * 89, 260 + 11 * Math.sin(i + phase))
    ctx.rotate(i % 2 ? 1.8 : -1.32)
    stem(ctx, [0, 0], [1, 7], [5, 11], 1.9)
    leaf(ctx, 0, 0, 21 + i % 4, 0, 82 - i % 4 * 3)
    ctx.restore()
  }
}
/** A single cartoon in the glazier’s book: a branch in front of water, distant hills and a low sun. The crossing has a radial bouquet instead. North to south the foliage goes from spring green to saffron. */
function cartoon(ctx: CanvasRenderingContext2D, index: number) {
  const season = index / (hall.bays.length - 1)
  const phase = index * 2.4
  const foliage = 154 - 80 * season
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, hsl.css(212 + 40 * season, 55, 41))
  sky.addColorStop(0.65, hsl.css(165 - 80 * season, 43, 82))
  sky.addColorStop(1, hsl.css(97 - 38 * season, 47, 76))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = lead
  const crossing = index === hall.middle
  const sunX = crossing ? 300 : 422 - 22 * Math.cos(phase)
  const sunY = crossing ? 137 : 75 + 18 * Math.sin(phase)
  const disc = (x: number, y: number, radius: number, tint: string) => {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = tint
    ctx.fill()
    ctx.stroke()
  }
  // Long curved cuts hold the sky together, bending back toward the sun.
  ctx.lineWidth = 1.4
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    ctx.beginPath()
    ctx.moveTo(sunX, sunY)
    ctx.quadraticCurveTo(sunX + 140 * Math.cos(angle - 0.2), sunY + 140 * Math.sin(angle - 0.2), sunX + 700 * Math.cos(angle), sunY + 700 * Math.sin(angle))
    ctx.stroke()
  }
  if (!crossing) {
    disc(sunX, sunY, 31, hsl.css(86, 56, 80))
    disc(sunX, sunY, 25, hsl.css(75, 83, 87))
  }
  // Low overlapping hills, pale in the distance; the nearer ones break into ribbons of water.
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    const at = (x: number) => 112 + i * 29 + Math.cos(x * 0.011 + i * 1.6 + phase) * (21 - i * 2) + Math.sin(x * 0.025 + phase - i) * 5
    ctx.moveTo(0, at(0))
    for (let x = 4; x <= width; x += 4) {
      ctx.lineTo(x, at(x))
    }
    ctx.lineTo(width, height)
    ctx.lineTo(0, height)
    ctx.closePath()
    ctx.fillStyle = hsl.css(202 - i * 6 + season * 25, 30 + i * 6, 62 - i * 6)
    ctx.fill()
    ctx.lineWidth = 2
    ctx.stroke()
  }
  ctx.save()
  if (crossing) {
    // At the crossing two trees carry a wheel of amber panes, the sun of the landscapes gathered into one rose. Compensate for this bay’s wider sheet so the wheel is round in the wall.
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side < 0 ? 600 : 0, 0)
      ctx.scale(side, 1)
      const trunk = stem(ctx, [58, 304], [165, 256], [270, 153], 6)
      for (const [t, dx, dy, size] of [[0.26, -48, -39, 42], [0.56, -16, -56, 56], [0.84, 5, -40, 43]]) {
        const [x, y] = trunk(t)
        stem(ctx, [x, y], [x + dx, y - 10], [x + dx, y + dy], 3)
        leaf(ctx, x + dx, y + dy, size, -0.47 + t * 0.21, 143 - t * 38)
      }
      ctx.restore()
    }
    ctx.translate(sunX, sunY)
    ctx.scale(0.74, 1)
    for (let i = 0; i < 10; i++) {
      const t = i * Math.PI / 5
      leaf(ctx, Math.sin(t) * 28, -Math.cos(t) * 28, 29, t, i % 2 ? 90 : 75)
    }
    disc(0, 0, 34, '#ab884b')
    disc(0, 0, 28, '#f4d28d')
    disc(-1, -1, 22, '#f5e1af')
  } else {
    if (index % 2) {
      ctx.translate(width, 0)
      ctx.scale(-1, 1)
    }
    bough(ctx, index, foliage)
  }
  ctx.restore()
  // A cut border in straw glass echoes the bronze archivolt and sill. It sits inside the light, not across the scene like a printed frame.
  ctx.beginPath()
  ctx.ellipse(300, 237, 291, 229, 0, Math.PI, 2 * Math.PI)
  ctx.lineTo(591, 291)
  ctx.lineTo(9, 291)
  ctx.closePath()
  ctx.lineWidth = 4.1
  ctx.strokeStyle = lead
  ctx.stroke()
  ctx.lineWidth = 1.9
  ctx.strokeStyle = '#e9c779'
  ctx.stroke()
}
/** Amber and sea-green rays around the original Lodge window. The clear rectangular center is a hole in the pane mesh, not a transparent patch in the texture. */
function transom(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#527979'
  ctx.fillRect(0, 0, width, height)
  ctx.translate(width / 2, 286)
  ctx.lineWidth = 2.2
  ctx.strokeStyle = lead
  const count = 19
  for (const [r, w] of [[420, 80], [340, 25], [315, 60], [255, 17], [238, 50], [188, 20], [168, 168]]) {
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI / count + Math.PI
      const b = a + Math.PI / count
      ctx.fillStyle = hsl.css(w < 30 ? 84 : 145 + 22 * Math.cos(r), 42 + i % 3 * 8, 63 + i % 2 * 11)
      ctx.beginPath()
      ctx.arc(0, 0, r, a, b)
      ctx.arc(0, 0, r - w, b, a, true)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
}
