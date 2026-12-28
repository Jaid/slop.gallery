import type {Section} from './sections.ts'

import {Vector3} from 'three/webgpu'

/** the station next to number `k` of a finer row, the last of which lies beside the last one here */
const beside = (k: number, spans: number, count: number) => Math.floor(k * spans / count)
/** the faces between open rows, each of which has a whole multiple of the spans of its coarser neighbor */
const span = (rows: ReadonlyArray<Section>) => {
  const indices: Array<number> = []
  let from = 0
  for (let i = 1; i < rows.length; i++) {
    const to = from + rows[i - 1].length
    const [a, b] = [rows[i - 1].length - 1, rows[i].length - 1]
    const count = Math.max(a, b)
    for (let k = 0; k < count; k++) {
      const [l, m] = [beside(k, a, count), beside(k + 1, a, count)]
      const [r, s] = [beside(k, b, count), beside(k + 1, b, count)]
      if (l !== m) {
        indices.push(from + l, from + m, to + s)
      }
      if (r !== s) {
        indices.push(from + l, to + s, to + r)
      }
    }
    from = to
  }
  return indices
}
/** the edges along the border of a sheet, which only one face has */
const border = (faces: ReadonlyArray<number>, count: number) => {
  const edges = new Map<number, readonly [from: number, to: number]>
  for (const [i, from] of faces.entries()) {
    const to = faces[i % 3 === 2 ? i - 2 : i + 1]
    // The face on the other side passes it the other way.
    if (!edges.delete(to * count + from)) {
      edges.set(from * count + to, [from, to])
    }
  }
  return edges.values()
}
/** the directions square to a sheet at each of its points */
const squareTo = (points: ReadonlyArray<Vector3>, faces: ReadonlyArray<number>) => {
  const normals = points.map(() => new Vector3)
  const [ahead, back, normal] = [new Vector3, new Vector3, new Vector3]
  for (let i = 0; i < faces.length; i += 3) {
    const face = faces.slice(i, i + 3)
    const [a, b, c] = face.map(corner => points[corner])
    normal.crossVectors(ahead.subVectors(b, a), back.subVectors(c, a)).normalize()
    for (const [k, corner] of face.entries()) {
      // By their angles, both sides of a fold count the same. By their areas, the larger one would turn the smaller one inside out.
      ahead.subVectors(points[face[(k + 1) % 3]], points[corner])
      back.subVectors(points[face[(k + 2) % 3]], points[corner])
      normals[corner].addScaledVector(normal, ahead.angleTo(back))
    }
  }
  return normals.map(square => square.normalize())
}

export type Shell = {
  indices: Array<number>
  points: Array<Vector3>
}

/** Gives a sheet two sides and a rim. `offset` leads from each of its points to the upper side, and just as far the other way to the lower one. */
export const thicken = (points: ReadonlyArray<Vector3>, faces: ReadonlyArray<number>, offset: (index: number) => Vector3): Shell => {
  const {length} = points
  const offsets = points.map((_, i) => offset(i))
  const indices = [...faces]
  for (let i = 0; i < faces.length; i += 3) {
    indices.push(length + faces[i], length + faces[i + 2], length + faces[i + 1])
  }
  for (const [a, b] of border(faces, length)) {
    indices.push(b, a, length + a, b, length + a, length + b)
  }
  return {
    indices,
    points: [...points.map((point, i) => point.clone().add(offsets[i])), ...points.map((point, i) => point.clone().sub(offsets[i]))],
  }
}

/**
 * A closed sheet with two sides and a rim, for cloth and paper. Its rows are open, and a row may have several times as many spans as the next one.
 *
 * `half` tells how thick each side is, by row and by the share of the way along it. The sheet is thick square to itself, or in the direction of `out`: what is folded over a plane never cuts through itself if that points out of the plane, however sharp its folds are.
 */
export default function shell(rows: ReadonlyArray<Section>, half: (row: number, share: number) => number, out?: (share: number) => Vector3): Shell {
  const middles = rows.flat()
  const faces = span(rows)
  const normals = out ? rows.flatMap(row => row.map((_, k) => out(k / (row.length - 1)))) : squareTo(middles, faces)
  const halves = rows.flatMap((row, i) => row.map((_, k) => half(i, k / (row.length - 1))))
  return thicken(middles, faces, i => normals[i].clone().multiplyScalar(halves[i]))
}
