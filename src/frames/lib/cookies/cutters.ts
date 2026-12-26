import type {PlanePoint} from '../ornaments.ts'

import {DEGREES_TO_RADIANS as degree} from 'math'

/** a closed outline, counterclockwise, about one unit long */
export type Outline = ReadonlyArray<PlanePoint>

/** A polygon with its corners rounded off by `radius`, or less where its sides are short, the way dough lets go of a cutter and settles in the oven. */
function rounded(corners: Outline, radius: number, steps = 4): Array<PlanePoint> {
  return corners.flatMap(([x, y], i) => {
    const toward = ([ox, oy]: PlanePoint) => {
      const share = Math.min(radius / Math.hypot(ox - x, oy - y), 0.48)
      return [x + (ox - x) * share, y + (oy - y) * share] as const
    }
    const [ax, ay] = toward(corners.at(i - 1)!)
    const [bx, by] = toward(corners[(i + 1) % corners.length])
    return Array.from({length: steps + 1}, (_, k): PlanePoint => {
      const t = k / steps
      const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t]
      return [ax * p + x * q + bx * r, ay * p + y * q + by * r]
    })
  })
}
/** The left half of an outline, from its top to its foot, and its mirror image. */
const mirrored = (half: Outline): Array<PlanePoint> => [...half, ...half.toReversed().filter(([x]) => x !== 0).map(([x, y]) => [-x, y] as const)]
/** points on a circle, counterclockwise */
export const arc = (x: number, y: number, radius: number, from: number, to: number, steps: number): Array<PlanePoint> => Array.from({length: steps + 1}, (_, i) => {
  const angle = (from + (to - from) * i / steps) * degree
  return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]
})
/** The outline of a strip of dough `half` as wide to either side of a path, its ends round. */
function strip(path: Outline, half: number): Array<PlanePoint> {
  const normals = path.map((_, i) => {
    const [ax, ay] = path[Math.max(0, i - 1)]
    const [bx, by] = path[Math.min(path.length - 1, i + 1)]
    const length = Math.hypot(bx - ax, by - ay)
    return [(by - ay) / length, (ax - bx) / length] as const
  })
  const side = (sign: number) => path.map(([x, y], i): PlanePoint => [x + normals[i][0] * half * sign, y + normals[i][1] * half * sign])
  const cap = (i: number, sign: number) => {
    const from = Math.atan2(normals[i][1] * sign, normals[i][0] * sign) / degree
    return arc(...path[i], half, from, from + 180, 6).slice(1, -1)
  }
  return [...side(1), ...cap(path.length - 1, 1), ...side(-1).toReversed(), ...cap(0, -1)]
}

/** The path down the middle of a candy cane, from its foot to the end of its crook. */
export const canePath: Outline = [[0.15, -0.4], [0.15, -0.2], [0.15, 0], [0.15, 0.19], ...arc(-0.045, 0.21, 0.195, 0, 180, 9).slice(1), [-0.24, 0.1]]
const spokes = Array.from({length: 6}, (_, i) => (i * 60 + 30) * degree)

/** What is in the drawer: the cutters every kitchen has, and one that was a present. */
export const cutters = {
  bauble: rounded(mirrored([[0, 0.51], [-0.085, 0.505], [-0.09, 0.365], ...arc(0, -0.065, 0.42, 104, 270, 11)]), 0.05),
  bell: rounded(mirrored([[0, 0.49], [-0.12, 0.47], [-0.22, 0.34], [-0.255, 0.08], [-0.3, -0.13], [-0.43, -0.29], [-0.4, -0.4], [-0.13, -0.41], [-0.09, -0.51], [0, -0.525]]), 0.1),
  bulb: rounded(mirrored([[0, 0.5], [-0.12, 0.5], [-0.125, 0.3], [-0.24, 0.2], [-0.29, 0.02], [-0.21, -0.25], [0, -0.53]]), 0.1),
  cane: strip(canePath, 0.108),
  goose: rounded([[0.48, 0.3], [0.33, 0.38], [0.27, 0.47], [0.14, 0.5], [0.02, 0.42], [0.02, 0.24], [0.03, 0.09], [-0.12, 0.05], [-0.31, 0.12], [-0.5, 0.22], [-0.48, 0.01], [-0.37, -0.2], [-0.16, -0.34], [-0.15, -0.47], [0.14, -0.47], [0.13, -0.34], [0.26, -0.24], [0.33, -0.05], [0.29, 0.1], [0.27, 0.23]], 0.07),
  heart: rounded(mirrored([[0, 0.29], [-0.1, 0.42], [-0.27, 0.45], [-0.43, 0.35], [-0.47, 0.17], [-0.38, -0.05], [-0.2, -0.27], [0, -0.48]]), 0.09),
  mitten: rounded([[0.21, -0.5], [0.22, -0.26], [0.26, 0.06], [0.2, 0.36], [0.02, 0.5], [-0.17, 0.38], [-0.21, 0.1], [-0.32, 0.17], [-0.43, 0.08], [-0.37, -0.08], [-0.2, -0.24], [-0.2, -0.5]], 0.1),
  round: Array.from({length: 36}, (_, i): PlanePoint => {
    const angle = i * 10 * degree
    const radius = i % 3 ? 0.49 : 0.447
    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  }),
  snowflake: rounded(spokes.flatMap(angle => [[0.27, -0.082], [0.5, -0.09], [0.5, 0.09], [0.27, 0.082]].map(([along, across]) => [Math.cos(angle) * along - Math.sin(angle) * across, Math.sin(angle) * along + Math.cos(angle) * across] as const)), 0.05),
  snowman: rounded(mirrored([[0, 0.53], [-0.14, 0.52], [-0.15, 0.4], [-0.235, 0.385], [-0.225, 0.315], ...arc(0, 0.2, 0.18, 155, 222, 3), ...arc(0, -0.215, 0.3, 128, 270, 9)]), 0.045),
  star: rounded(Array.from({length: 10}, (_, i): PlanePoint => {
    const angle = (90 + i * 36) * degree
    const radius = i % 2 ? 0.27 : 0.545
    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  }), 0.075),
  stocking: rounded([[0.27, 0.5], [-0.18, 0.5], [-0.185, 0.29], [-0.13, 0.26], [-0.14, -0.08], [-0.4, -0.2], [-0.46, -0.37], [-0.34, -0.48], [-0.02, -0.43], [0.19, -0.31], [0.245, -0.08], [0.22, 0.26], [0.275, 0.29]], 0.09),
  tree: rounded(mirrored([[0, 0.54], [-0.225, 0.19], [-0.135, 0.165], [-0.335, -0.1], [-0.22, -0.13], [-0.43, -0.39], [-0.1, -0.4], [-0.1, -0.53], [0, -0.53]]), 0.055),
} satisfies Record<string, Outline>
export type Cutter = keyof typeof cutters

const simpler = new WeakMap<Outline, Map<number, Array<PlanePoint>>>
/** The outline without the points it can do without: whichever makes the smallest triangle with its neighbors goes first, until none smaller than `detail` hundredths of a square unit is left. */
export function simplified(outline: Outline, detail: number): Array<PlanePoint> {
  const known = simpler.get(outline) ?? new Map<number, Array<PlanePoint>>
  simpler.set(outline, known)
  const before = known.get(detail)
  if (before) {
    return before
  }
  const points = outline.map(point => point)
  const triangle = (i: number) => {
    const [[ax, ay], [x, y], [bx, by]] = [points.at(i - 1)!, points[i], points[(i + 1) % points.length]]
    return Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / 2
  }
  const areas = points.map((_, i) => triangle(i))
  while (points.length > 8) {
    const least = areas.indexOf(Math.min(...areas))
    if (areas[least] >= detail / 100) {
      break
    }
    points.splice(least, 1)
    areas.splice(least, 1)
    for (const i of [(least + points.length - 1) % points.length, least % points.length]) {
      areas[i] = triangle(i)
    }
  }
  known.set(detail, points)
  return points
}
