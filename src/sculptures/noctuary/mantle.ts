import type Carving from '../lib/Carving.ts'

import {circle, cubic, curve, samples, v} from '../lib/sections.ts'

const {PI, sin, cos, sqrt} = Math

/** Alternating rows of scallops on a single barrel. Slip each lip out over a narrower throat. */
export function breast(stone: Carving) {
  const pattern = [[0, 0.045], [0.18, 0.072], [0.5, 0.044], [0.89, 0.006]]
  /** height, radius and depth of the barrel’s axis from its bottom to its top, at one angle around it */
  const meridian = (a: number, detail: number) => {
    const rows = samples(6, i => pattern.map(([t, relief]) => {
      const scallop = cos(10 * a + i * PI)
      const h = 2.329 + (i + t) * 0.204 - scallop * 0.071 * (1 - 2 * t) - 0.04 * cos(a)
      return [h, sqrt(1 - ((h - 3.04) / 0.947) ** 2) * (0.734 + relief * (1 + scallop * 0.86)), 0.061 + 0.3 * (h - 3)]
    })).flat()
    // Without corners, or they would come and go along the lips.
    return curve([[2.136, 0, -0.162], ...rows, [3.791, 0, 0.27]], detail, {crease: 180})
  }
  stone.loft(detail => {
    const meridians = circle(80 * detail, a => meridian(a, detail))
    return meridians[0].map(([, width], i) => circle(width ? meridians.length : 1, (a, k) => {
      const [h, r, z] = meridians[k][i]
      return v(r * sin(a), h, z + r * cos(a))
    }))
  })
  // Match the mean relief rather than wrapping only the crests of the six rows.
  const hull = stone.hulls.at(-1)!
  hull.points = hull.points.map(p => v(p.x * 0.95, p.y, p.z * 0.95))
}

/** A section through a quill: the shaft rises between two hollows. */
const vane = (n: number, t: number, full: boolean, point: (across: number, outward: number) => ReturnType<typeof v>) => {
  if (t === 0 || t === 1) {
    return [point(0, 0)]
  }
  const width = sin(PI * (full ? t ** 0.87 : t ** 1.18)) ** (full ? 0.45 : 0.56)
  return circle(n, a => {
    const x = sin(a)
    const ridge = cos(a) * (0.661 + 0.52 * cos(a) ** 14 + 0.32 * x * x)
    return point(width * x, (0.35 + 0.65 * width) * ridge)
  })
}

export function mantle(stone: Carving) {
  // Splayed tail, shorter at the outside and deeply dished from side to side.
  for (let j = -3; j <= 3; j++) {
    const f = j / 3
    stone.loft(detail => samples(9 * detail + 1, i => {
      const t = i / (9 * detail)
      const p = cubic(v(0.344 * f, 2.94, -0.31), v(0.535 * f, 2.41, -0.6), v(0.589 * f, 1.96, -0.974), v(0.692 * f, 1.238 + 0.406 * f * f, -1.368 + 0.145 * f * f), t)
      return vane(12 * detail, t, false, (x, y) => v(p.x + 0.155 * x, p.y - 0.05 * y, p.z + 0.11 * y + 0.058 * f * x))
    }))
  }
  for (const sign of [-1, 1]) {
    // The wrist of the wing. A broad sweep across the shoulders keeps the individual feathers bound together.
    const joint = [[2.6, 0.826, 0, 0], [2.77, 0.935, 0.32, 0.465], [3.04, 0.914, 0.44, 0.59], [3.232, 0.866, 0.439, 0.56], [3.413, 0.782, 0.372, 0.491], [3.536, 0.707, 0.25, 0.342], [3.607, 0.611, 0, 0]]
    stone.loft(detail => curve(joint, detail).map(([h, x, rx, rz]) => circle(rx ? 32 * detail : 1, a => {
      const r = 1 - 0.065 * (0.5 + 0.5 * cos(8 * a)) ** 2
      return v(sign * (x + rx * cos(a) * r), h - 0.061 * r * rx * cos(8 * a), rz * sin(a) * r - 0.037)
    })))
    for (let j = 0; j < 7; j++) {
      const f = j / 6
      const bow = sin(f * PI)
      const tip = v(1.126 + 0.342 * bow - 0.382 * f, 0.804 + 1.083 * f - 0.158 * bow, 0.794 - 2.243 * f)
      const root = v(0.762 + 0.197 * bow, 3.387, 0.37 - 0.752 * f)
      const elbow = v(1.036 + 0.441 * bow, 3.302, 0.591 - 1.272 * f)
      const bend = v(1.402 + 0.158 * bow - 0.429 * f, 2.13 + 0.11 * f, 0.45 - 1.893 * f)
      const line = (t: number) => cubic(root, elbow, bend, tip, t)
      const pinion = (t: number, cover: boolean, detail: number) => {
        const p = line(cover ? 0.08 + 0.544 * t : t)
        const a = 0.755 - 1.59 * f
        const width = cover ? 0.194 : 0.216
        return vane((cover ? 16 : 20) * detail, t, cover, (x, y) => {
          const lift = (cover ? 0.094 : 0.142) * y + (cover ? 0.125 : 0) + 0.035 * x
          return v(sign * (p.x + lift * cos(a) - x * width * sin(a)), p.y + f * 0.097 * x, p.z + x * width * cos(a) + lift * sin(a))
        })
      }
      stone.loft(detail => samples(15 * detail + 1, i => pinion(i / (15 * detail), false, detail)), [5, 11])
      stone.loft(detail => samples(9 * detail + 1, i => pinion(i / (9 * detail), true, detail)), [4])
    }
  }
}
