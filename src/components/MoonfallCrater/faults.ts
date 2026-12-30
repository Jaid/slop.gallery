import {mulberry32} from 'math/random'

// Unroll just the part swept by the shock, in polar coordinates. About 16 mm per texel at the rope, with room for a six-meter split.
export const [columns, rows] = [4096, 384]
export const texel = [1 / columns, 1 / rows] as const
export const reach = 6.4
const scale = rows / reach
export const spread = 0.049

type Tip = {
  width: number
  x: number
  y: number
}

/**
 * A single, continuous fracture map for the room. R is signed distance to the torn edge and G the local half-width. Keeping distances rather than colors lets even a very close view resolve the edge, including the grit breaking up its outline in the shader.
 */
export default function faults() {
  const state = mulberry32.create(0x71_46_53)
  const random = () => mulberry32.sample(state)
  const jitter = () => random() * 2 - 1
  const bytes = new Uint8Array(columns * rows * 2)
  const halo = spread * scale
  const perUnit = 127.5 / halo
  const wrapMask = columns - 1
  // Union of tapered segments. Address through the seam, just like RepeatWrapping on the GPU.
  function score(a: Tip, b: Tip) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const square = dx * dx + dy * dy
    const margin = halo + Math.max(a.width, b.width)
    const top = Math.max(0, Math.ceil(Math.min(a.y, b.y) - margin - 0.5))
    const bottom = Math.min(rows - 1, Math.floor(Math.max(a.y, b.y) + margin - 0.5))
    const left = Math.ceil(Math.min(a.x, b.x) - margin - 0.5)
    const right = Math.floor(Math.max(a.x, b.x) + margin - 0.5)
    for (let y = top; y <= bottom; y++) {
      const v = y + 0.5 - a.y
      for (let x = left; x <= right; x++) {
        const u = x + 0.5 - a.x
        const t = Math.max(0, Math.min(1, (u * dx + v * dy) / square))
        const width = a.width + (b.width - a.width) * t
        // Reject points outside the halo or already closer to another crack before taking the square root.
        const i = (y * columns + (x & wrapMask)) * 2
        const limit = width + (127 - bytes[i]) / perUnit
        const ex = u - t * dx
        const ey = v - t * dy
        const distanceSquared = ex * ex + ey * ey
        if (limit <= 0 || distanceSquared > limit * limit || bytes[i] === 255) {
          continue
        }
        bytes[i] = Math.min(255, Math.round(127.5 + (width - Math.sqrt(distanceSquared)) * perUnit))
        bytes[i + 1] = Math.min(255, Math.round(width / halo * 255))
      }
    }
  }
  function split(a: Tip, b: Tip, branches: number) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    if (length < 3) {
      score(a, b)
      return
    }
    // Kinks at all scales, the biggest changes of bearing where the fault forks.
    const t = 0.5 + 0.13 * jitter()
    const bend = jitter() * (length > 75 ? 0.13 : 0.21)
    const joint = {
      x: a.x + dx * t - dy * bend,
      y: a.y + dy * t + dx * bend,
      width: (a.width + (b.width - a.width) * t) * (1 + jitter() * 0.24),
    }
    if (branches && length > 11.5 && random() < 0.43) {
      const heading = Math.atan2(dy, dx) + Math.sign(bend) * (0.32 + random() * 1.05)
      propagate({
        ...joint,
        width: joint.width * (0.29 + random() * 0.39),
      }, heading, length * (0.24 + random() * 0.42), branches - 1)
    }
    split(a, joint, branches)
    split(joint, b, branches)
  }
  function propagate(a: Tip, heading: number, length: number, branches: number) {
    split(a, {
      x: a.x + Math.cos(heading) * length,
      y: a.y + Math.sin(heading) * length,
      width: 0,
    }, branches)
  }
  for (let i = 0; i < 48; i++) {
    const x = (i + random() * 0.8) * columns / 48
    const long = i % 3 === 0
    const length = long ? 4.65 + random() * 1.39 : 0.85 + random() * 3.45
    const width = (0.012 + random() * 0.014 + (long ? 0.017 : 0)) * scale
    propagate({
      x,
      y: -1.5,
      width,
    }, Math.PI / 2 + jitter() * 0.25, length * scale, 2)
    // Short, oblique cross fractures shatter the lip between the long spokes.
    propagate({
      x: x + 31.5,
      y: -0.5,
      width: width * 0.6,
    }, Math.PI / 2 + jitter() * 1.35, (0.4 + random() * 1.3) * scale, 1)
  }
  return bytes
}
