import type {Section} from '../lib/sections.ts'

import {v} from '../lib/sections.ts'

const {min} = Math

/** the height of an edge that runs around a block, half its width and half its depth there */
export type Course = readonly [height: number, width: number, depth: number]
/** the lower and the upper edge of a face that runs around a block */
export type Face = readonly [from: Course, to: Course]

/** The sections of a rectangular block. It has none but its courses, as everything between them is flat. The `arris` is how much is cut off each of its corners, which catches a strip of light even in the shade. */
export default function ashlar(x: number, z: number, courses: ReadonlyArray<Course>, arris = 0): Array<Section> {
  const rows = courses.map(([height, width, depth]) => {
    if (width === 0) {
      return [v(x, height, z)]
    }
    const cut = min(arris, width * 0.46, depth * 0.46)
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([i, j]) => {
      if (cut === 0) {
        return [v(x + i * width, height, z + j * depth)]
      }
      const one = v(x + i * (width - cut), height, z + j * depth)
      const other = v(x + i * width, height, z + j * (depth - cut))
      return i === j ? [other, one] : [one, other]
    })
  })
  const top = courses.at(-1)!
  return [[v(x, courses[0][0], z)], ...rows, ...top[1] === 0 ? [] : [[v(x, top[0], z)]]]
}
