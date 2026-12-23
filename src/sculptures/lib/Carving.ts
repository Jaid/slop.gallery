import type {Section} from './sections.ts'
import type {Vector3} from 'three/webgpu'

import {middle, samples} from './sections.ts'

export type CarvedPart = {
  /** the angle between two faces in degrees from which on their edge stays sharp */
  crease: number
  indices: Array<number>
  points: Array<Vector3>
}
export type CarvedHull = {
  points: Array<Vector3>
  /** the stone this piece stands for, in m³ */
  volume: number
}

/** the volume of the tetrahedron between a face and a point, negative if the face turns toward it */
const tetrahedron = (a: Vector3, b: Vector3, c: Vector3, {x, y, z}: Vector3) => {
  const ax = a.x - x
  const ay = a.y - y
  const az = a.z - z
  const bx = b.x - x
  const by = b.y - y
  const bz = b.z - z
  return ((ay * bz - az * by) * (c.x - x) + (az * bx - ax * bz) * (c.y - y) + (ax * by - ay * bx) * (c.z - z)) / 6
}

/** Collects the closed forms a sculpture is carved from, which may run into each other, together with the convex pieces that thrown things bounce off. `CarvedGeometry` joins them. */
export default class Carving {
  readonly hulls: Array<CarvedHull> = []
  readonly parts: Array<CarvedPart> = []

  collider(points: Array<Vector3>, volume: number) {
    this.hulls.push({
      points,
      volume,
    })
  }

  /** Lofts a form whose first span is a broad flat sole, parted into eight sectors that touch the socket independently. Its rings have a multiple of eight stations. */
  foot(rows: Array<Section>, cuts: Array<number>) {
    const index = this.hulls.length
    this.loft(rows, cuts)
    const [{volume}] = this.hulls.splice(index, 1)
    for (let i = 0; i < 8; i++) {
      this.collider(rows.slice(0, cuts[0] + 1).flatMap(row => {
        if (row.length === 1) {
          return row
        }
        const span = row.length / 8
        return [middle(row), ...samples(span + 1, k => row[(i * span + k) % row.length])]
      }), volume / 8)
    }
  }

  /** Stitches the sections in sequence. `cuts` are the sections that part its colliders, so they follow a bent form instead of spanning its bow. */
  loft(rows: Array<Section>, cuts: Array<number> = [], periodic = false, crease?: number) {
    const points = rows.flat()
    const indices: Array<number> = []
    const spans: Array<CarvedHull> = []
    let offset = 0
    let start = 0
    let weight = 0
    const count = periodic ? rows.length : rows.length - 1
    for (let i = 0; i < count; i++) {
      const a = rows[i]
      const b = rows[(i + 1) % rows.length]
      const end = (offset + a.length) % points.length
      const centerA = middle(a)
      const centerB = middle(b)
      for (let k = 0; k < Math.max(a.length, b.length); k++) {
        const l = k % a.length
        const m = (k + 1) % a.length
        const r = k % b.length
        const s = (k + 1) % b.length
        if (l !== m) {
          indices.push(offset + l, offset + m, end + s)
        }
        if (r !== s) {
          indices.push(offset + l, end + s, end + r)
        }
        // Split the wedge between corresponding sectors into three tetrahedra.
        weight += Math.abs(tetrahedron(a[l], a[m], b[s], centerA)) + Math.abs(tetrahedron(a[l], b[s], b[r], centerA)) + Math.abs(tetrahedron(b[r], b[s], centerB, centerA))
      }
      if (cuts.includes(i + 1) || i + 1 === count) {
        spans.push({
          points: [...rows.slice(start, i + 1).flat(), ...b],
          volume: weight,
        })
        start = i + 1
        weight = 0
      }
      offset = end
    }
    const volume = this.part(points, indices, crease)
    const total = spans.reduce((sum, span) => sum + span.volume, 0)
    for (const span of spans) {
      this.collider(span.points, volume * span.volume / total)
    }
  }

  /** adds a closed form and returns its volume */
  part(points: Array<Vector3>, indices: Array<number>, crease = 67) {
    let volume = 0
    for (let i = 0; i < indices.length; i += 3) {
      volume += tetrahedron(points[indices[i]], points[indices[i + 1]], points[indices[i + 2]], points[0])
    }
    if (volume < 0) {
      indices.reverse()
    }
    this.parts.push({
      points,
      indices,
      crease,
    })
    return Math.abs(volume)
  }
}
