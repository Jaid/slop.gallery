import {mulberry32} from 'math/random'

/** how many pixels the tile is wide and high */
export const size = 512

/** A tile of the pale speckled stone of the gallery’s stairs, slabs and balconies, its flecks carrying on over its edges. */
export default function stone() {
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#c9c3b1'
  ctx.fillRect(0, 0, size, size)
  const state = mulberry32.create(91)
  const rand = () => mulberry32.sample(state)
  for (let i = 0; i < 28_000; i++) {
    const x = rand() * size
    const y = rand() * size
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,240' : '60,57,45'},${rand() * 0.15})`
    const rx = rand() * 2.5
    const ry = rand() * 1.6
    const rotation = rand() * 6
    const radius = Math.max(rx, ry)
    const offsetX = x < radius ? size : (x + radius > size ? -size : 0)
    const offsetY = y < radius ? size : (y + radius > size ? -size : 0)
    const dot = (dx: number, dy: number) => {
      ctx.beginPath()
      ctx.ellipse(x + dx, y + dy, rx, ry, rotation, 0, Math.PI * 2)
      ctx.fill()
    }
    dot(0, 0)
    if (offsetY) {
      dot(0, offsetY)
    }
    if (!offsetX) {
      continue
    }
    dot(offsetX, 0)
    if (offsetY) {
      dot(offsetX, offsetY)
    }
  }
  // A canvas starts at its top, a field at v = 0.
  const {data} = ctx.getImageData(0, 0, size, size)
  const pixels = new Uint8Array(data.length)
  for (let y = 0; y < size; y++) {
    pixels.set(data.subarray(y * size * 4, (y + 1) * size * 4), (size - y - 1) * size * 4)
  }
  return pixels
}
