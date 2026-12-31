import {mulberry32} from 'math/random'

const size = 512
const count = size * size
const byte = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 255)
const smooth = (t: number) => t * t * (3 - 2 * t)

/** A block of limestone full of fossils, which its slabs are cut from at several scales: clouds in red, filled fissures in green, broken shells in blue and pores in alpha. */
export default function calcite() {
  const state = mulberry32.create(34_971)
  const rand = () => mulberry32.sample(state)
  const lattice = Float32Array.from({length: count}, () => rand() - 0.5)
  const cloud = new Float32Array(count)
  const grain = new Float32Array(count)
  for (let pitch = 128; pitch >= 1; pitch /= 2) {
    const period = size / pitch
    const weight = 0.63 * (pitch / 128) ** 0.35
    for (let i = 0; i < count; i++) {
      const x = i % size / pitch
      const y = Math.floor(i / size) / pitch
      const u = Math.floor(x)
      const v = Math.floor(y)
      const a = smooth(x - u)
      const b = smooth(y - v)
      const next = (u + 1) % period
      const row = v * period
      const below = (v + 1) % period * period
      const value = (lattice[row + u] * (1 - a) + lattice[row + next] * a) * (1 - b) + (lattice[below + u] * (1 - a) + lattice[below + next] * a) * b
      cloud[i] += value * weight
      if (pitch <= 8) {
        grain[i] += value * 0.46
      }
    }
  }
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext('2d', {willReadFrequently: true})!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  // Broken arcs of white spar with a darker rind.
  for (let i = 0; i < 670; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = 1.4 + rand() ** 3 * 14
    const angle = rand() * Math.PI * 2
    const span = 0.6 + rand() * 2.8
    const ratio = 0.3 + rand() * 0.7
    for (let dx = -size; dx <= size; dx += size) {
      for (let dy = -size; dy <= size; dy += size) {
        if (x + dx < -20 || x + dx > size + 20 || y + dy < -20 || y + dy > size + 20) {
          continue
        }
        ctx.beginPath()
        ctx.ellipse(x + dx, y + dy, r, r * ratio, angle, 0, span)
        ctx.strokeStyle = '#383838'
        ctx.lineWidth = r * 0.17 + 1.5
        ctx.stroke()
        ctx.lineWidth -= 1.14
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
      }
    }
  }
  const {data} = ctx.getImageData(0, 0, size, size)
  const pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  for (let i = 0; i < count; i++) {
    const phase = i / count + i % size / size + cloud[i] * 0.36 + grain[i] * 0.014
    const distance = Math.abs(phase - Math.round(phase))
    const seam = Math.max(0, 1 - distance * 10)
    const dark = Math.max(0, 1 - distance * 63)
    const slip = Math.max(0, 1 - Math.abs(distance - 0.027) * 70)
    pixels[i * 4] = byte(cloud[i] + 0.5)
    pixels[i * 4 + 1] = byte((seam * 0.26 + dark * 0.94 - slip * 0.18) * (0.79 + grain[i]) + 0.15)
    pixels[i * 4 + 3] = byte(0.57 + grain[i] * 0.41 - Math.max(0, -grain[i] - 0.27) * 3.2)
  }
  return pixels
}
