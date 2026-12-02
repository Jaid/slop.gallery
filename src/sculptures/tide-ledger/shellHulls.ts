import type {Matrix4} from 'three/webgpu'

import {MathUtils, Vector3} from 'three/webgpu'

import {lipPoint, mouth, septa, shellPoint} from './shell.ts'

type Wall = readonly [outside: Vector3, inside: Vector3]
type Hull = {
  points: Float32Array
  share: number
}
const {lerp} = MathUtils
const u = new Vector3
const v = new Vector3
const w = new Vector3
/** Six times a signed tetrahedron volume. Three tetrahedra fill the wedge between two triangular faces. */
const tetra = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) => u.subVectors(b, a).cross(v.subVectors(c, a)).dot(w.subVectors(d, a))
const wedge = ([a, a1]: Wall, [b, b1]: Wall, [c, c1]: Wall) => tetra(a, b, c, a1) + tetra(a1, b, c, b1) + tetra(a1, b1, c, c1)

/** A single hull would fill the eye, the chambers and the mouth with invisible stone. Bound small patches between the actual surfaces instead. */
export default function shellHulls(placement: Matrix4) {
  const hulls: Array<Hull> = []
  const strip = (from: number, to: number, bands: ReadonlyArray<number>, bored = false) => {
    for (let k = 1; k < bands.length; k++) {
      const points: Array<number> = []
      const add = (p: Vector3) => points.push(p.x, p.y, p.z)
      let previous: Array<Wall> = []
      let volume = 0
      for (let i = 0; i <= 4; i++) {
        const t = lerp(from, to, i / 4)
        const row: Array<Wall> = []
        for (let j = 0; j <= 4; j++) {
          const s = lerp(bands[k - 1], bands[k], j / 4)
          const wall = [shellPoint(t, s), bored ? shellPoint(t, s, true) : shellPoint(t, 1 - s)] as const
          row.push(wall)
          for (const p of wall) {
            add(p.applyMatrix4(placement))
          }
          if (t === mouth) {
            add(lipPoint(s, Math.PI / 2).applyMatrix4(placement))
          }
          if (i > 0 && j > 0) {
            volume += wedge(previous[j - 1], row[j - 1], wall) + wedge(previous[j - 1], wall, previous[j])
          }
        }
        previous = row
      }
      hulls.push({
        points: new Float32Array(points),
        share: Math.abs(volume),
      })
    }
  }
  let first = 0
  const advance = (last: number) => {
    // The innermost, nearly sealed chambers need no subdivision. On the open flank, staves follow the curvature across each scoop.
    const bands = first < 4 ? [0, 0.5] : (first < 9 ? [0, 0.25, 0.5] : [0, 1 / 6, 0.25, 1 / 3, 0.5])
    strip(first, last, bands)
    first = last
  }
  for (let i = 1; i <= septa; i++) {
    if (i < 5) {
      advance(i)
    } else {
      // Keep the crest in a different hull than the floors on either side of it.
      advance(i - 7 / 32)
      advance(Math.min(septa, i + 7 / 32))
    }
  }
  const staves = Array.from({length: 13}, (_, i) => i / 12)
  for (let i = septa; i < mouth; i += 0.5) {
    strip(i, i + 0.5, staves, true)
  }
  const total = hulls.reduce((sum, hull) => sum + hull.share, 0)
  for (const hull of hulls) {
    hull.share /= total
  }
  return hulls
}
