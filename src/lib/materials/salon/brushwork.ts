import {mulberry32} from 'math/random'

import {byte} from '../antechamber/mineral.ts'

/** the texels along either side */
export const size = 768
const clamp = (x: number) => Math.min(1, Math.max(0, x))

/**
 * A swatch of lime brushed over wet lime. Every stroke presses hard on the way in, pushes a little paste out to its sides, lifts off and lets the bristles part, so the tufts of the brush leave tracks of their own.
 *
 * The density of the paint is in red, its burnish in green and the slopes of the strokes in blue and alpha, so even the glints filter down with the color.
 */
export default function brushwork() {
  const state = mulberry32.create(4317)
  const random = () => mulberry32.sample(state)
  const coat = new Float32Array(size * size)
  const polish = new Float32Array(coat.length)
  for (let pass = 0; pass < 420; pass++) {
    const x = Math.floor(random() * size)
    const y = Math.floor(random() * size)
    const angle = random() * Math.PI * 2
    const s = Math.sin(angle)
    const c = Math.cos(angle)
    const radius = 11 + random() * (pass < 180 ? 31 : 15)
    const length = radius * (1.45 + random() * 2.4)
    const bow = (random() - 0.5) * length * 0.37
    const pressure = 0.5 + 0.44 * random()
    const pigment = (random() - 0.5) * 1.12
    const shine = (random() - 0.5) * 1.18
    const reachX = Math.ceil(Math.abs(c) * length + Math.abs(s) * (radius + Math.abs(bow)))
    const reachY = Math.ceil(Math.abs(s) * length + Math.abs(c) * (radius + Math.abs(bow)))
    // Long and short hairs in clumps. A few skip, making narrow tracks through the pass.
    const hairs = Float32Array.from({length: Math.ceil(radius * 2) + 2}, () => random() - 0.5)
    for (let j = -reachY; j <= reachY; j++) {
      const row = (y + j + size) % size
      for (let k = -reachX; k <= reachX; k++) {
        const u = (k * c + j * s) / length
        if (Math.abs(u) >= 1) {
          continue
        }
        const across = j * c - k * s + bow * u * u
        const v = across / radius
        if (Math.abs(v) >= 1) {
          continue
        }
        const h = Math.floor(across + radius)
        const tuft = hairs[h] + hairs[h + 1] * 0.62
        const flank = 1 - Math.abs(v) - u * u * 0.17
        const start = (1 + u - v * v * 0.28 + tuft * 0.16) * 5
        const end = (1 - u - v * v * 0.27 - tuft * 0.46) * 1.45
        const cover = clamp(Math.min(start, end, flank * 9))
        if (cover <= 0) {
          continue
        }
        const rim = clamp(1 - Math.abs(flank * radius - 1.8) * 0.55)
        const wet = pressure * cover * (0.87 - tuft * 0.36)
        const i = row * size + (x + k + size) % size
        coat[i] += (pigment - coat[i] + tuft * 0.245 + rim * 0.29) * wet
        polish[i] += (shine - polish[i] - tuft * 0.33 - rim * 0.32) * wet
      }
    }
  }
  const pixels = new Uint8Array(coat.length * 4)
  for (let i = 0; i < coat.length; i++) {
    const x = i % size
    const dx = coat[x === size - 1 ? i + 1 - size : i + 1] - coat[x === 0 ? i + size - 1 : i - 1]
    const dy = coat[(i + size) % coat.length] - coat[(i + coat.length - size) % coat.length]
    pixels[i * 4] = byte(128 + coat[i] * 256)
    pixels[i * 4 + 1] = byte(128 + polish[i] * 256)
    pixels[i * 4 + 2] = byte(128 + dx * 340)
    pixels[i * 4 + 3] = byte(128 + dy * 340)
  }
  return pixels
}
