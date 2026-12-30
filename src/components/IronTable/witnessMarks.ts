import {mulberry32} from 'math/random'

export const [width, height] = [2048, 1024]

/** R: bright cuts where an edge has skated. G: burns and old liquid rings. B: dark nicks and flecks thrown by the fire. */
export default function witnessMarks() {
  const state = mulberry32.create(3821)
  const roll = () => mulberry32.sample(state)
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', {willReadFrequently: true})!
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'lighter'
  // Repeat only strokes that straddle an edge. A texel is about 2.6 mm on the bench.
  function stamp(x: number, y: number, draw: () => void) {
    ctx.save()
    for (const u of [x, x < width / 2 ? x + width : x - width]) {
      for (const v of [y, y < height / 2 ? y + height : y - height]) {
        if (!(u > -240 && u < width + 240 && v > -240 && v < height + 240)) {
          continue
        }
        ctx.setTransform(1, 0, 0, 1, u, v)
        draw()
      }
    }
    ctx.restore()
  }
  for (let i = 0; i < 23; i++) {
    const x = width * roll()
    const y = height * roll()
    const r = 12 + roll() ** 2 * 42
    const arc = roll() * Math.PI * 2
    const density = roll()
    stamp(x, y, () => {
      ctx.strokeStyle = '#00ff00'
      ctx.fillStyle = '#00ff00'
      ctx.globalAlpha = 0.06 + density * 0.13
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fill()
      for (const w of [11, 5, 2]) {
        ctx.lineWidth = w
        ctx.globalAlpha = (0.32 + density * 0.55) / w
        ctx.beginPath()
        ctx.arc(0, 0, r, arc + w * 0.1, arc + 4.65 + density * 1.41)
        ctx.stroke()
      }
    })
  }
  // Long drag marks with a faint companion cut, as from a vise dragged across the top.
  for (let i = 0; i < 36; i++) {
    const x = width * roll()
    const y = height * roll()
    const direction = (roll() - 0.5) * 1.8
    const r = 40 + roll() * 170
    const separation = roll() * 17
    for (const offset of [0, separation]) {
      ctx.globalAlpha = (roll() * 0.46 + 0.1) * (offset ? 0.38 : 1)
      ctx.strokeStyle = '#ff0000'
      ctx.lineWidth = 0.39 + roll() * 0.92
      stamp(x, y, () => {
        ctx.rotate(direction)
        ctx.beginPath()
        ctx.moveTo(-r, offset)
        ctx.quadraticCurveTo(0, offset - 11, r, offset + 3)
        ctx.stroke()
      })
    }
  }
  for (let i = 0; i < 125; i++) {
    const x = width * roll()
    const y = height * roll()
    const angle = roll() * Math.PI
    const reach = 20 + 138 * roll() ** 3
    const strokes = 6 + roll() * 32
    for (let j = 0; j < strokes; j++) {
      const direction = angle + (roll() - 0.5) * 0.56
      const length = roll() ** 2 * reach
      ctx.globalAlpha = 0.08 + roll() ** 2 * 0.8
      ctx.fillStyle = roll() < 0.76 ? '#ff0000' : '#0000ff'
      const cut = 0.35 + roll() ** 3 * 1.15
      stamp(x + roll() * 92, y + roll() * 65, () => {
        ctx.rotate(direction)
        ctx.beginPath()
        ctx.moveTo(-length * 0.55, 0)
        ctx.lineTo(0, cut)
        ctx.lineTo(length * 0.45, 0)
        ctx.lineTo(length * 0.1, -cut * 0.37)
        ctx.fill()
      })
    }
    for (let j = 0; j < 42; j++) {
      const r = 0.4 + roll() ** 6 * 2.4
      ctx.globalAlpha = 0.1 + roll() * 0.8
      ctx.fillStyle = roll() > 0.7 ? '#00ff00' : '#0000ff'
      stamp(x + (roll() - 0.5) * 135, y + (roll() - 0.5) * 128, () => {
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.fill()
      })
    }
  }
  const {data} = ctx.getImageData(0, 0, width, height)
  // Upside down, as a canvas starts at its top and a texture at v = 0.
  const pixels = new Uint8Array(data.length)
  const stride = width * 4
  for (let row = 0; row < height; row++) {
    pixels.set(data.subarray(row * stride, (row + 1) * stride), (height - 1 - row) * stride)
  }
  return pixels
}
