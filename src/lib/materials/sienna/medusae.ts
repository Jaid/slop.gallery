import type Cartoon from '#src/rooms/sienna/carpet/Cartoon.ts'

import {mulberry32} from 'math/random'

import sheet from './sheet.ts'

export const size = {
  width: 2304,
  height: 1536,
}

/** Two schools, sea fans and plankton. They move independently in the shader. */
export default function medusae() {
  const state = mulberry32.create(89)
  const random = () => mulberry32.sample(state)
  const pixels = sheet(size, a => {
    a.ctx.globalCompositeOperation = 'lighter'
    for (const [x, y, scale, tilt] of [[447, 534, 1.11, 12], [1031, 823, 0.41, -19], [1589, 673, 0.84, -13], [1910, 411, 0.52, -21]]) {
      a.place(x, y, () => jelly(a, 'red', random), tilt, scale)
    }
    for (let i = 0; i < 10; i++) {
      a.place(140 + 218 * i + random() * 86, 330 + random() * 713, () => jelly(a, 'lime', random), random() * 62 - 31, 0.12 + random() * 0.31)
    }
    reef(a, random)
  })
  for (let i = 3; i < pixels.length; i += 4) {
    pixels[i] = 0
  }
  const count = size.width * size.height
  for (let i = 0; i < count / 1000; i++) {
    pixels[Math.floor(random() * count) * 4 + 3] = random() * 255
  }
  return pixels
}

/** A translucent bell with radial canals, a scalloped skirt, fine fishing threads and four curling ribbons inside them. Accumulate light, not opacity. */
function jelly(a: Cartoon, light: string, random: () => number) {
  const {ctx} = a
  const shine = (x: number, y: number, radius: number, strength: number) => {
    const bloom = ctx.createRadialGradient(x, y, 0, x, y, radius)
    bloom.addColorStop(0, light)
    bloom.addColorStop(1, 'transparent')
    ctx.globalAlpha = strength
    ctx.fillStyle = bloom
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  shine(0, -28, 324, 0.26)
  shine(0, -32, 113, 0.39)
  // Tentacles stream away from the bell, some bearing little bright beads.
  for (let i = 0; i < 25; i++) {
    const strand = new Path2D
    const x = (random() - 0.5) * 262
    const end = 231 + random() * 480
    const phase = random() * Math.PI * 2
    const length = 30 + random() * 41
    for (let y = 0; y < end; y += 6) {
      const u = x * (1 - 0.6 * Math.sin(y / 220)) + Math.sin(y / length + phase) * 19 - Math.sin(y / 112) * 34
      strand.lineTo(u, y)
      if (random() >= 0.059) {
        continue
      }
      ctx.globalAlpha = random() * 0.6
      a.oval(u, y, 1.5, 2.4, light)
    }
    ctx.globalAlpha = 0.18 + random() * 0.29
    a.path(strand, null, [light, 0.7 + random() * 1.7])
  }
  for (let i = 0; i < 4; i++) {
    const length = 16 + random() * 7
    for (let y = 0; y < 430; y += 3) {
      const wave = y / length + i * 1.76
      const x = (i - 1.5) * 26 + Math.sin(wave) * 19 - Math.sin(y / 112) * 34
      const r = (14 + Math.cos(wave * 2) * 9) * (1 - y / 450)
      ctx.globalAlpha = (1 + Math.cos(wave)) * 0.061
      a.oval(x, y, r, 7, light)
      ctx.globalAlpha = 0.19
      a.oval(x - r, y, 1.4, 3.4, light)
    }
  }
  const bell = 'M-158 0C-158 -198 158 -198 158 0Q0 77 -158 0'
  ctx.globalAlpha = 0.16
  a.path(bell, light, [light, 10])
  ctx.globalAlpha = 0.55
  a.path(bell, null, [light, 3])
  for (let i = -4; i <= 4; i++) {
    const u = i * 39
    const v = 37 * (1 - (i / 4) ** 2)
    ctx.globalAlpha = 0.38
    a.path(`M${u} ${v}C${u - 3} -109 ${u * 0.5} -143 0 -147`, null, [light, 2.4])
    if (i !== 4) {
      ctx.globalAlpha = 0.72
      a.path(`M${u} ${v}q21 34 39 ${-2.4 * (2 * i + 1)}`, null, [light, 3.5])
    }
    shine(u, v, 14, 0.66)
  }
  for (let i = 0; i < 170; i++) {
    const x = (random() - 0.5) * 302
    const y = -140 * Math.sqrt(1 - (x / 154) ** 2) * random() ** 0.46
    const r = 0.75 + random() ** 3 * 3.8
    ctx.globalAlpha = 0.65 * random()
    a.oval(x, y, r, r, light)
  }
}
/** Branching sea fans. They stay near the glass, silhouetted against the open water. */
function reef(a: Cartoon, random: () => number) {
  // Stroke all the branches of a gauge together. Anything growing past one end reappears at the other.
  const fans = Array.from({length: 13}, () => new Path2D)
  function branch(x: number, y: number, height: number, turn: number, depth: number) {
    const path = fans[Math.floor(height * 0.095)]
    const dx = Math.sin(turn) * height
    const dy = -Math.cos(turn) * height
    path.moveTo(x, y)
    path.quadraticCurveTo(x + dx * 0.5 - dy * 0.17, y + dy * 0.5 + dx * 0.17, x + dx, y + dy)
    if (depth > 0) {
      branch(x + dx, y + dy, height * (0.64 + random() * 0.21), turn - random() * 0.73, depth - 1)
      branch(x + dx, y + dy, height * (0.54 + random() * 0.28), turn + random() * 0.91, depth - 1)
    }
  }
  for (let i = 0; i < 58; i++) {
    branch(random() * size.width, 1480, 41 + random() ** 2 * 87, (random() - 0.5) * 0.94, 6)
  }
  for (const [i, path] of fans.entries()) {
    for (const x of [-size.width, 0, size.width]) {
      a.place(x, 0, () => a.path(path, null, ['blue', i + 0.65]))
    }
  }
}
