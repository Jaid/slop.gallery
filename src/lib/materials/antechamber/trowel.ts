import {mulberry32} from 'math/random'

import {byte} from './mineral.ts'

export const size = 640
const clamp = (x: number) => Math.max(0, Math.min(1, x))

/** Curving passes of a small steel trowel, feathered out to one end. Pressure squeezes a little lime up along one edge, and grains caught under the blade draw tracks through it. Red is the lime left behind, green its polish, blue and alpha the slopes of the coat. */
export default function trowel() {
  const state = mulberry32.create(70)
  const rand = () => mulberry32.sample(state)
  const data = new Uint8Array(size * size * 4)
  data.fill(128)
  for (let i = 0; i < 300; i++) {
    const x = rand() * size
    const y = rand() * size
    const a = rand() * 2 * Math.PI
    const c = Math.cos(a)
    const s = Math.sin(a)
    const length = 30 + rand() * 69
    const radius = 15 + rand() * 27
    const sweep = rand() * 2 - 1
    const tone = (rand() - 0.5) * 195
    const polish = rand() * 215 + 22
    const drag = rand() * 0.76 + 0.16
    const reachX = Math.ceil(Math.abs(c) * length + Math.abs(s) * radius * (1 + Math.abs(sweep)))
    const reachY = Math.ceil(Math.abs(s) * length + Math.abs(c) * radius * (1 + Math.abs(sweep)))
    const tracks = Float32Array.from({length: 2 * Math.ceil(radius) + 2}, () => (rand() < 0.08 ? rand() : 0))
    for (let j = -reachY; j <= reachY; j++) {
      const row = (Math.floor(y) + j + size) % size
      for (let k = -reachX; k <= reachX; k++) {
        const u = (k * c + j * s) / length
        if (Math.abs(u) > 1) {
          continue
        }
        const v = (j * c - k * s) / radius + u * u * sweep
        const d = 1 - u ** 4 - v * v
        if (d <= 0) {
          continue
        }
        const skip = tracks[Math.floor((v + 1) * radius)]
        const press = clamp((1 + u) * 0.78) * drag * (1 - 0.34 * skip)
        const wet = clamp(d * (3 + 15 * (1 - u))) * press
        const edge = clamp(1 - Math.abs(d * radius - 2) * 0.43) * press
        const offset = (row * size + (Math.floor(x) + k + size) % size) * 4
        data[offset] = byte(data[offset] * (1 - wet) + (128 + tone - 45 * skip) * wet + 63 * edge)
        data[offset + 1] = byte(data[offset + 1] * (1 - wet) + polish * wet - 32 * edge)
      }
    }
  }
  for (let i = 0; i < data.length; i += 4) {
    const left = i % (size * 4) === 0 ? i + (size - 1) * 4 : i - 4
    const right = i % (size * 4) === (size - 1) * 4 ? i - (size - 1) * 4 : i + 4
    data[i + 2] = byte(128 + (data[right] - data[left]) * 2)
    data[i + 3] = byte(128 + (data[(i + 4 * size) % data.length] - data[(i + data.length - 4 * size) % data.length]) * 2)
  }
  return data
}
