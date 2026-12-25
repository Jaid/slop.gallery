import {clamp} from 'math'

type Table = ReadonlyArray<ReadonlyArray<number>>

/** how steeply a column passes a row */
const slope = (rows: Table, i: number, column: number) => {
  const last = rows.length - 1
  const step = (from: number) => rows[from + 1][0] - rows[from][0]
  const rise = (from: number) => (rows[from + 1][column] - rows[from][column]) / step(from)
  if (i === 0 || i === last) {
    return rise(i === 0 ? 0 : last - 1)
  }
  const before = rise(i - 1)
  const after = rise(i)
  if (before * after <= 0) {
    return 0
  }
  const a = 2 * step(i) + step(i - 1)
  const b = step(i) + 2 * step(i - 1)
  return (a + b) / (a / before + b / after)
}

/**
 * The values of smooth functions of a table’s first column that pass through the values in its others. Like `curve`, no value overshoots its neighbors.
 *
 * Outside of the table, the values at its ends persist.
 */
export const interpolate = (rows: Table, at: number) => {
  const last = rows.length - 1
  let i = 0
  while (i < last - 1 && at > rows[i + 1][0]) {
    i++
  }
  const step = rows[i + 1][0] - rows[i][0]
  const t = clamp((at - rows[i][0]) / step, 0, 1)
  const u = 1 - t
  return Array.from({length: rows[0].length - 1}, (_, k) => {
    const column = k + 1
    return rows[i][column] * (1 + 2 * t) * u * u + rows[i + 1][column] * (3 - 2 * t) * t * t + step * t * u * (slope(rows, i, column) * u - slope(rows, i + 1, column) * t)
  })
}
/** the smooth functions of one table. A module’s own tables are better kept bare and passed to `interpolate`, as the build doesn’t bake what depends on a function made while loading. */
export const track = (rows: Table) => (at: number) => interpolate(rows, at)
