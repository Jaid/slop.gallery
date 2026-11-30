import type {Shell} from './shell.ts'

type Hull = {
  points: Float32Array
  share: number
}

/** Wrap each shell wall separately from the beds on either side. The small end needs fewer tiles; the large cups must admit an orb almost to the back. */
export default function shellHulls({rows, walls}: Shell) {
  const hulls: Array<Hull> = []
  const across = rows[0].length - 1
  const tile = (start: number, end: number, left: number, right: number) => {
    const points: Array<number> = []
    const along = samples(start, end)
    const cross = samples(left, right)
    let volume = 0
    for (const [i, row] of along.entries()) {
      for (const [j, col] of cross.entries()) {
        const {back, crest, front} = rows[row][col]
        points.push(...back, ...front)
        if (crest) {
          points.push(...crest)
        }
        if (i + 1 === along.length || j + 1 === cross.length) {
          continue
        }
        // Integrate the stone between the skins: projected area of the mid-surface quadrilateral times its mean thickness.
        const b = rows[along[i + 1]][col]
        const c = rows[along[i + 1]][cross[j + 1]]
        const d = rows[row][cross[j + 1]]
        const diagonal = c.front.clone().add(c.back).sub(front).sub(back)
        const other = d.front.clone().add(d.back).sub(b.front).sub(b.back)
        const thick = front.clone().sub(back).add(b.front).sub(b.back).add(c.front).sub(c.back).add(d.front).sub(d.back)
        volume += Math.abs(diagonal.cross(other).dot(thick)) / 32
      }
    }
    hulls.push({
      points: new Float32Array(points),
      share: volume,
    })
  }
  for (const [cell, wall] of walls.entries()) {
    const wallSpan = wall.tier < 2 ? across / 2 : across / 4
    const bedSpan = wall.tier < 1 ? across / 2 : across / 4
    const end = walls[cell + 1]?.start ?? rows.length - 1
    const mid = wall.tier < 2 ? end : Math.round((end + wall.end) / 2)
    for (let j = 0; j < across; j += wallSpan) {
      tile(wall.start, wall.end, j, j + wallSpan)
    }
    for (let j = 0; j < across; j += bedSpan) {
      tile(wall.end, mid, j, j + bedSpan)
      if (mid !== end) {
        tile(mid, end, j, j + bedSpan)
      }
    }
  }
  const volume = hulls.reduce((sum, hull) => sum + hull.share, 0)
  for (const hull of hulls) {
    hull.share /= volume
  }
  return hulls
}

/** Sparse samples with both ends included, so neighboring tiles always meet. */
function samples(start: number, end: number) {
  const count = Math.ceil((end - start) / 3)
  return Array.from({length: count + 1}, (_, i) => Math.round(start + i / count * (end - start)))
}
