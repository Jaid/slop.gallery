import type {Point} from '../lib/SquaredPaper.ts'

/** the corners of a cell counterclockwise from its own, and where each edge between them runs */
const corners = [[0, 0], [1, 0], [1, 1], [0, 1]] as const

/**
 * The outlines of everywhere a field reaches `level`, as closed loops with the higher side on their left, seen with +z up the page. None may reach the rim of the grid.
 *
 * @param field row by row, the first at the origin
 */
export default function contours(field: ArrayLike<number>, columns: number, level: number, {cell, origin: [left, top]}: {
  cell: number
  origin: Point
}): Array<Array<Point>> {
  const rows = field.length / columns
  /** where the outline leaves each cell edge to, by the edge’s key */
  const next = new Map<number, number>
  const places = new Map<number, Point>
  const value = (column: number, row: number) => field[row * columns + column] - level
  /** the key of an edge, which both cells beside it agree on */
  const edgeKey = (column: number, row: number, side: number) => {
    const isAlongX = side % 2 === 0
    const x = column + (side === 1 ? 1 : 0)
    const z = row + (side === 2 ? 1 : 0)
    return (z * columns + x) * 2 + (isAlongX ? 0 : 1)
  }
  const crossing = (column: number, row: number, side: number) => {
    const key = edgeKey(column, row, side)
    if (!places.has(key)) {
      const [ax, az] = corners[side]
      const [bx, bz] = corners[(side + 1) % 4]
      const [a, b] = [value(column + ax, row + az), value(column + bx, row + bz)]
      const share = a / (a - b)
      places.set(key, [left + (column + ax + (bx - ax) * share) * cell, top + (row + az + (bz - az) * share) * cell])
    }
    return key
  }
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const inside = corners.map(([x, z]) => value(column + x, row + z) >= 0)
      // Walking round the cell, the outline comes in where the field falls below the level and leaves where it rises over it again.
      const falls = [0, 1, 2, 3].filter(side => inside[side] && !inside[(side + 1) % 4])
      const rises = [0, 1, 2, 3].filter(side => !inside[side] && inside[(side + 1) % 4])
      for (const from of falls) {
        // Of two ways across a saddle, take the one that cuts off the lower corner right ahead.
        const to = rises.length === 1 ? rises[0] : rises.find(side => side === (from + 1) % 4) ?? rises[0]
        next.set(crossing(column, row, from), crossing(column, row, to))
      }
    }
  }
  const loops: Array<Array<Point>> = []
  while (next.size) {
    const loop: Array<Point> = []
    let key = next.keys().next().value!
    while (next.has(key)) {
      loop.push(places.get(key)!)
      const following = next.get(key)!
      next.delete(key)
      key = following
    }
    loops.push(loop)
  }
  return loops
}

/** Evens out a loop to points about `spacing` apart, each the average of the stretch round it, which takes the corners of the grid out. */
export function relax(loop: ReadonlyArray<Point>, spacing: number): Array<Point> {
  const lengths = loop.map(([x, z], index) => {
    const [nextX, nextZ] = loop[(index + 1) % loop.length]
    return Math.hypot(nextX - x, nextZ - z)
  })
  const total = lengths.reduce((sum, length) => sum + length, 0)
  const count = Math.max(6, Math.round(total / spacing))
  const samples: Array<Point> = []
  let index = 0
  let passed = 0
  // Four samples to a point
  for (let sample = 0; sample < count * 4; sample++) {
    const way = sample / (count * 4) * total
    while (passed + lengths[index] < way) {
      passed += lengths[index]
      index++
    }
    const [x, z] = loop[index]
    const [nextX, nextZ] = loop[(index + 1) % loop.length]
    const share = lengths[index] ? (way - passed) / lengths[index] : 0
    samples.push([x + (nextX - x) * share, z + (nextZ - z) * share])
  }
  const weights = [1, 2, 3, 4, 3, 2, 1]
  return Array.from({length: count}, (_, point): Point => {
    const sum = [0, 0]
    for (const [offset, weight] of weights.entries()) {
      const [x, z] = samples[(point * 4 + offset - 3 + samples.length) % samples.length]
      sum[0] += x * weight / 16
      sum[1] += z * weight / 16
    }
    return [sum[0], sum[1]]
  })
}

/** The area of a loop, negative for one that runs the other way, like that of a hole. */
export const signedArea = (loop: ReadonlyArray<Point>) => loop.reduce((sum, [x, z], index) => {
  const [nextX, nextZ] = loop[(index + 1) % loop.length]
  return sum + (x * nextZ - nextX * z) / 2
}, 0)
export const isInside = ([x, z]: Point, loop: ReadonlyArray<Point>) => loop.reduce((inside, [ax, az], index) => {
  const [bx, bz] = loop[(index + 1) % loop.length]
  return az > z !== bz > z && x < ax + (z - az) / (bz - az) * (bx - ax) ? !inside : inside
}, false)
