import type {Vec3} from 'math'

import {lerp} from 'math'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {chambers, perTurn, whorl} from './whorl.ts'

const side = 12 // divisible into both halves and thirds for the collider spans
const count = 4 * side
const rimDepths = Array.from({length: 5}, (_, k) => (1 + Math.cos(Math.PI * (k + 1) / 6)) / 2)
// [width along the whorl, span across it, depth] of the section through a chamber: a fine arris on the cut face, a deep scoop and a smaller vent belled out into the reverse.
const profiles = [
  [0.92, 0.87, 0],
  [0.88, 0.85, 0.008],
  [0.86, 0.84, 0.025],
  [0.84, 0.83, 0.075],
  [0.82, 0.81, 0.19],
  [0.78, 0.78, 0.34],
  [0.73, 0.73, 0.5],
  [0.66, 0.66, 0.65],
  [0.6, 0.59, 0.79],
  [0.57, 0.54, 0.89],
  [0.58, 0.55, 0.955],
  [0.61, 0.59, 0.988],
  [0.68, 0.67, 1],
] as const
const halfDepth = 1 + profiles.findIndex(([, , depth]) => depth >= 0.5)
/** Counterclockwise around the opening as seen from the cut. Each meridian runs from a square’s border through the shell and back to the same border on the reverse. */
const pattern = Array.from({length: count}, (_, j) => {
  const s = 2 * (j % side) / side - 1
  const [v, u] = [[s, -1], [1, s], [-s, 1], [-1, -s]][Math.floor(j / side)]
  const norm = (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6) ** (1 / 2.6) // rounded windows inside four-sided cells
  const bore = profiles.map(([width, span, depth]): Vec3 => [
    (1 + u / norm * width) / 2 + 0.038 * depth,
    (1 + v / norm * span) / 2 + 0.055 * depth,
    depth,
  ])
  const along = (u + 1) / 2
  const across = (v + 1) / 2
  const [ventU, ventV] = bore.at(-1)!
  // Sample the broad, folded flank, too, not just the edge of its opening.
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    bore.push([lerp(ventU, along, t), lerp(ventV, across, t), 1])
  }
  return {
    along,
    across,
    bore,
  }
})

type Rail = {
  back: number
  front: number
  rim?: Array<number>
}
type Meridian = {
  rail: Rail
  skin: Array<number>
}
type Chamber = {
  freeSides: Array<boolean>
  ring: Array<Meridian>
}

/** Approximate stone volume between neighboring meridians by the projected area between rail and half-depth bore times local thickness. */
function stoneWeight(points: Array<Vec3>, a: Meridian, b: Meridian) {
  const p = points[a.rail.front]
  const q = points[b.rail.front]
  const h = points[a.skin[halfDepth]]
  const g = points[b.skin[halfDepth]]
  const area = Math.abs((q[0] - h[0]) * (g[1] - p[1]) - (q[1] - h[1]) * (g[0] - p[0])) / 2
  return area * (p[2] - points[a.rail.back][2] + q[2] - points[b.rail.back][2]) / 2
}
/** Short convex lengths follow the stone webs without capping the windows. Adjacent chambers contribute the two faces of their common wall to the same hull. */
function stoneHulls(cells: Array<Chamber>, points: Array<Vec3>) {
  const webs = new Map<string, {
    cloud: Array<number>
    weight: number
  }>
  for (const [i, {freeSides, ring}] of cells.entries()) {
    for (const [edge, free] of freeSides.entries()) {
      const station = edge === 2 ? i + 1 : i
      const span = edge % 2 === 0 && station >= chambers - perTurn ? side / 3 : side / 2 // finer along the large, bowed septa
      for (let j = edge * side; j < (edge + 1) * side; j += span) {
        const first = ring[j].rail.front
        const last = ring[(j + span) % count].rail.front
        const key = `${Math.min(first, last)}:${Math.max(first, last)}`
        const web = webs.getOrInsertComputed(key, () => ({
          cloud: [],
          weight: 0,
        }))
        for (let k = j; k < j + span; k++) {
          web.weight += stoneWeight(points, ring[k], ring[(k + 1) % count])
        }
        for (const k of [j, j + span / 2, j + span]) {
          const {rail, skin} = ring[k % count]
          for (let layer = 0; layer < skin.length - 1; layer += 3) {
            web.cloud.push(...points[skin[layer]])
          }
          web.cloud.push(...points[rail.back])
          if (free) {
            for (const id of rail.rim!) {
              web.cloud.push(...points[id])
            }
          }
        }
      }
    }
  }
  const total = webs.values().reduce((sum, web) => sum + web.weight, 0)
  return Array.from(webs.values(), ({cloud, weight}) => ({
    points: new Float32Array(cloud),
    share: weight / total,
  }))
}

/** A pierced shell cut from one piece. Neighboring chambers share vertices, including where one turn beds into the next. */
export default class SoundingsGeometry extends BufferGeometry {
  readonly hulls: ReturnType<typeof stoneHulls>
  constructor() {
    super()
    const points: Array<Vec3> = []
    const indices: Array<number> = []
    const vertex = (p: Vec3) => points.push(p) - 1
    const rails = new Map<number, Rail>
    const railAt = (along: number, across: number) => {
      if (across === 0 && along >= perTurn) {
        along -= perTurn
        across = 1
      }
      const key = Math.round(along * side) * (side + 1) + Math.round(across * side)
      return rails.getOrInsertComputed(key, () => ({
        front: vertex(whorl(along, across, 0)),
        back: vertex(whorl(along, across, 1)),
      }))
    }
    const stitch = (a: Array<number>, b: Array<number>) => {
      for (let k = 1; k < a.length; k++) {
        indices.push(a[k - 1], b[k - 1], b[k], a[k - 1], b[k], a[k])
      }
    }
    const cells = Array.from({length: chambers}, (_, i) => {
      const freeSides = [i === 0, i >= chambers - perTurn, i === chambers - 1, i < perTurn]
      const ring = pattern.map(({along, across, bore}) => {
        const rail = railAt(i + along, across)
        return {
          rail,
          skin: [rail.front, ...bore.map(([u, v, d]) => vertex(whorl(i + u, v, d))), rail.back],
        }
      })
      // Close only the exposed edges: the periphery, the end cuts and the little eye. Shared rails are inside the stone.
      const rimAt = (j: number) => {
        const {rail} = ring[j]
        const {along, across} = pattern[j]
        return rail.rim ??= [rail.back, ...rimDepths.map(depth => vertex(whorl(i + along, across, depth))), rail.front]
      }
      for (const [j, a] of ring.entries()) {
        const k = (j + 1) % count
        stitch(a.skin, ring[k].skin)
        if (freeSides[Math.floor(j / side)]) {
          stitch(rimAt(j), rimAt(k))
        }
      }
      return {
        freeSides,
        ring,
      }
    })
    this.setIndex(indices)
    this.setAttribute('position', new Float32BufferAttribute(points.flat(), 3))
    this.computeVertexNormals()
    this.hulls = stoneHulls(cells, points)
  }
}
