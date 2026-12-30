import StableRandom from 'stable-random'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

const byte = (value: number) => Math.min(255, Math.max(0, Math.round(127.5 + value)))
/** A small bank of filtered noise, not a repeating piece of floor. R: smooth undulations, G: ragged islands of scale, B: grit, A: narrow drags left by tools. */
export default function toolMarks() {
  const size = 256
  const random = new StableRandom({id: 'forge-tool-marks'})
  const data = new Uint8Array(size * size * 4)
  const grit = random.bytes({size: size * size})
  const octave = (pitch: number) => {
    const n = size / pitch
    const values = random.next().bytes({size: n * n})
    const at = (x: number, y: number) => values[y % n * n + x % n] - 127.5
    return (u: number, v: number) => {
      const x = Math.floor(u / pitch)
      const y = Math.floor(v / pitch)
      const a = u / pitch - x
      const b = v / pitch - y
      const s = a * a * (3 - 2 * a)
      const t = b * b * (3 - 2 * b)
      return (at(x, y) * (1 - s) + at(x + 1, y) * s) * (1 - t) + (at(x, y + 1) * (1 - s) + at(x + 1, y + 1) * s) * t
    }
  }
  const [broad, swell, crust, chips, dust] = [32, 16, 8, 4, 2].map(octave)
  for (const [i, fleck] of grit.entries()) {
    const x = i % size
    const y = Math.floor(i / size)
    data[i * 4] = byte(broad(x, y) * 0.79 + swell(x, y) * 0.3)
    data[i * 4 + 1] = byte(crust(x, y) * 0.55 + chips(x, y) * 0.43 + dust(x, y) * 0.33 + (fleck - 127.5) * 0.24)
    data[i * 4 + 2] = fleck
  }
  // Scribe fine tapered scratches, wrapping the strokes themselves across the edges so their mipmaps join too.
  for (let i = 0; i < 160; i++) {
    const x = random.next().roll() * size
    const y = random.next().roll() * size
    const angle = random.next().roll() * Math.PI
    const length = 2 + random.next().roll({easing: 'cubicIn'}) * 42
    const weight = random.next().roll() * 200 + 55
    for (let j = 0; j < length; j += 0.5) {
      const u = x + j * Math.cos(angle)
      const v = y + j * Math.sin(angle)
      const pressure = Math.sin(Math.PI * j / length) * weight
      for (let a = Math.floor(u); a <= u + 1; a++) {
        for (let b = Math.floor(v); b <= v + 1; b++) {
          const k = ((a + size) % size + b % size * size) * 4 + 3
          data[k] = Math.max(data[k], pressure * (1 - Math.abs(u - a)) * (1 - Math.abs(v - b)))
        }
      }
    }
  }
  const marks = new DataTexture(data, size, size)
  marks.name = 'Forge tool marks'
  marks.wrapS = RepeatWrapping
  marks.wrapT = RepeatWrapping
  marks.anisotropy = 4
  marks.minFilter = LinearMipmapLinearFilter
  marks.magFilter = LinearFilter
  marks.generateMipmaps = true
  marks.needsUpdate = true
  return marks
}
