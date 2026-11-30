import type {PlanePoint, RestingSurface} from './ornaments.ts'

import {sheet} from './ornaments.ts'

/**
 * A slender raised rib along a path on a frame. Its two edges sink into the field and its crown is rounded. Unlike a tube with separate skirt rows, this uses only the round itself, leaving room for more repeats on large works. A closed path repeats its first point at the end.
 */
export default function rib(path: ReadonlyArray<PlanePoint>, radius: (t: number) => number, rest: RestingSurface, {detail, flatten = 1, kind, closed = false}: {
  closed?: boolean
  detail: number
  flatten?: number
  kind: number
}) {
  const last = path.length - 1
  const normals = path.map((_, index) => {
    const previous = closed ? (index + last - 1) % last : Math.max(0, index - 1)
    const next = closed ? (index + 1) % last : Math.min(last, index + 1)
    const [ax, ay] = path[previous]
    const [bx, by] = path[next]
    const length = Math.hypot(bx - ax, by - ay)
    return [-(by - ay) / length, (bx - ax) / length] as const
  })
  const across = 2 * detail
  return sheet(last, across, (column, row) => {
    const [x, y] = path[column]
    const [nx, ny] = normals[column]
    const angle = (row / across - 0.5) * Math.PI
    const width = radius(column / last)
    const px = x + nx * Math.sin(angle) * width
    const py = y + ny * Math.sin(angle) * width
    return [px, py, rest(px, py) - 0.001 + Math.cos(angle) * (width * flatten + 0.001)]
  }, {
    kind,
    wrap: closed,
  })
}
