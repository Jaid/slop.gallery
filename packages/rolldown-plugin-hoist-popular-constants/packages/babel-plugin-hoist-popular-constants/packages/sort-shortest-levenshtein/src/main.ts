type Entry<T> = {
  bytes: number
  index: number
  item: T
  /** the text’s code points */
  points: ReadonlyArray<string>
}

const encoder = new TextEncoder
/** the edit distance between two texts’ code points, or any number from `limit` on once it is certain to reach that */
const levenshteinDistance = (left: ReadonlyArray<string>, right: ReadonlyArray<string>, limit: number) => {
  const width = right.length
  if (Math.abs(left.length - width) >= limit) {
    return limit
  }
  const row = new Uint32Array(width + 1)
  for (let index = 1; index <= width; index++) {
    row[index] = index
  }
  for (const [leftIndex, leftPoint] of left.entries()) {
    let diagonal = row[0]
    let previous = leftIndex + 1
    let minimum = previous
    row[0] = previous
    for (let rightIndex = 0; rightIndex < width; rightIndex++) {
      const above = row[rightIndex + 1]
      const substituted = leftPoint === right[rightIndex] ? diagonal : diagonal + 1
      const inserted = Math.min(previous, above) + 1
      previous = Math.min(substituted, inserted)
      row[rightIndex + 1] = previous
      minimum = Math.min(minimum, previous)
      diagonal = above
    }
    // No later row falls below the minimum of this one.
    if (minimum >= limit) {
      return limit
    }
  }
  return row[width]
}
const closestIndex = <T>(entries: Array<Entry<T>>, points: ReadonlyArray<string>) => {
  let bestIndex = 0
  let bestDistance = Number.POSITIVE_INFINITY
  for (const [index, entry] of entries.entries()) {
    const distance = levenshteinDistance(points, entry.points, bestDistance)
    if (!(distance < bestDistance)) {
      continue
    }
    bestDistance = distance
    bestIndex = index
  }
  return bestIndex
}

/**
 * Sorts by UTF-8 byte length, chaining equal-length values by nearest Levenshtein distance.
 */
export default function sortShortestLevenshtein<T>(items: Iterable<T>, getText: (item: T) => string = String): Array<T> {
  const entries = Array.from(items, (item, index): Entry<T> => {
    const text = getText(item)
    return {
      bytes: encoder.encode(text).byteLength,
      index,
      item,
      points: Iterator.from(text).toArray(),
    }
  })
  entries.sort((left, right) => left.bytes - right.bytes || left.index - right.index)
  const result: Array<T> = []
  let previousPoints: ReadonlyArray<string> | undefined
  for (let start = 0; start < entries.length;) {
    let end = start + 1
    while (end < entries.length && entries[end].bytes === entries[start].bytes) {
      end++
    }
    const remaining = entries.slice(start, end)
    let nextIndex = previousPoints === undefined ? 0 : closestIndex(remaining, previousPoints)
    while (remaining.length) {
      const [next] = remaining.splice(nextIndex, 1)
      result.push(next.item)
      previousPoints = next.points
      nextIndex = remaining.length ? closestIndex(remaining, previousPoints) : 0
    }
    start = end
  }
  return result
}
